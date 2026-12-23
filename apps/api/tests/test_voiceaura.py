from datetime import date, timedelta
import os
import tempfile

# Use an isolated temp SQLite DB for tests BEFORE importing app modules
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"
os.environ["LLM_PROVIDER"] = "simulator"

from fastapi.testclient import TestClient  # noqa: E402
import pytest  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _auth_headers(client: TestClient) -> tuple[dict, dict]:
    r = client.post("/api/auth/demo")
    assert r.status_code == 200
    data = r.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["business"]


def test_health_and_public_demo_business(client: TestClient):
    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["telephony_provider"] == "plivo"

    pub = client.get("/api/public/demo-business")
    assert pub.status_code == 200
    assert pub.json()["region"] == "IN"
    assert len(pub.json()["sample_scenarios"]) >= 3


def test_booking_conflict_reschedule_cancel_and_ics(client: TestClient):
    headers, business = _auth_headers(client)
    target = date.today() + timedelta(days=3)
    if target.weekday() == 6:
        target += timedelta(days=1)

    services = client.get("/api/services", headers=headers).json()
    svc_id = services[0]["id"]

    slots = client.get(
        f"/api/availability?date={target.isoformat()}&service_id={svc_id}",
        headers=headers,
    )
    assert slots.status_code == 200
    slot_list = slots.json()
    assert len(slot_list) >= 2

    chosen = slot_list[0]["start_time"]
    created = client.post(
        "/api/bookings",
        headers=headers,
        json={
            "service_id": svc_id,
            "customer_name": "Karan Patel",
            "customer_phone_e164": "9876543210",
            "start_time": chosen,
            "notes": "Test booking",
        },
    )
    assert created.status_code == 200
    booking = created.json()
    assert booking["booking_code"].startswith("VA-")
    assert booking["customer_phone_e164"] == "+919876543210"

    # Double-booking same slot must fail with 409 Conflict
    dup = client.post(
        "/api/bookings",
        headers=headers,
        json={
            "service_id": svc_id,
            "customer_name": "Other Caller",
            "customer_phone_e164": "+919999988888",
            "start_time": chosen,
        },
    )
    assert dup.status_code == 409

    # Reschedule to another open slot
    alt = slot_list[-1]["start_time"]
    resched = client.post(
        f"/api/bookings/{booking['id']}/reschedule",
        headers=headers,
        json={"new_start_time": alt},
    )
    assert resched.status_code == 200
    assert resched.json()["status"] == "rescheduled"

    # Valid RFC 5545 .ics calendar feed
    ics = client.get(f"/api/calendar/{business['slug']}.ics?token={business['ics_token']}")
    assert ics.status_code == 200
    assert "BEGIN:VCALENDAR" in ics.text
    assert booking["booking_code"] in ics.text

    # Cancel booking
    cancelled = client.post(
        f"/api/bookings/{booking['id']}/cancel",
        headers=headers,
        json={"reason": "Travel"},
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"


def test_ws_hinglish_multiturn_booking(client: TestClient):
    headers, _ = _auth_headers(client)
    before_count = len(client.get("/api/bookings", headers=headers).json())

    with client.websocket_connect("/ws/demo-call?source=web_demo") as ws:
        started = ws.receive_json()
        assert started["event"] == "session.started"
        call_id = started["call_id"]

        ws.send_json({"type": "user_message", "text": "Kal shaam 6 baje dental cleaning book karna hai"})
        r1 = ws.receive_json()
        assert r1["event"] == "assistant.reply"
        assert r1["language"] == "hinglish"
        assert any(t["tool_name"] == "check_availability" for t in r1["tools"])

        ws.send_json({"type": "user_message", "text": "Mera naam Priya Nair, 9845077788"})
        r2 = ws.receive_json()
        assert r2["event"] == "assistant.reply"
        assert r2["outcome"] == "booked"
        assert r2["booking_code"] and r2["booking_code"].startswith("VA-")
        assert any(t["tool_name"] == "book_appointment" for t in r2["tools"])

        ws.send_json({"type": "end_call"})
        ended = ws.receive_json()
        assert ended["event"] == "session.ended"
        assert ended["call"]["id"] == call_id

    after_count = len(client.get("/api/bookings", headers=headers).json())
    assert after_count == before_count + 1

    # Verify full transcript & tool invocations saved
    detail = client.get(f"/api/calls/{call_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["transcripts"]) >= 5
    assert len(detail.json()["tool_invocations"]) >= 2


def test_ws_escalation_and_plivo_xml(client: TestClient):
    with client.websocket_connect("/ws/demo-call?source=mobile_test") as ws:
        ws.receive_json()
        ws.send_json({"type": "user_message", "text": "I have severe pain and bleeding, connect me to a human doctor urgently!"})
        reply = ws.receive_json()
        assert reply["outcome"] == "escalated"
        assert any(t["tool_name"] == "transfer_to_human" for t in reply["tools"])
        ws.send_json({"type": "end_call"})
        ws.receive_json()

    xml = client.post("/api/telephony/plivo/answer")
    assert xml.status_code == 200
    assert "<Stream" in xml.text
    assert "mulaw" in xml.text


def test_template_switching_india_to_us_and_back(client: TestClient):
    headers, _ = _auth_headers(client)
    us = client.post("/api/business/apply-template", headers=headers, json={"template": "auto_service"})
    assert us.status_code == 200
    assert us.json()["business"]["region"] == "US"
    assert us.json()["business"]["currency"] == "USD"

    clinic = client.post("/api/business/apply-template", headers=headers, json={"template": "clinic"})
    assert clinic.status_code == 200
    assert clinic.json()["business"]["region"] == "IN"
    assert clinic.json()["business"]["currency"] == "INR"
