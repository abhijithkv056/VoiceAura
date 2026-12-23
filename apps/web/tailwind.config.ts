import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#0B1220",
        mist: "#F6F8FC",
        brand: {
          50: "#EEF6FF",
          100: "#D9EAFF",
          500: "#2563EB",
          600: "#1D4ED8",
          700: "#1E40AF",
        },
        teal: {
          50: "#ECFEFF",
          500: "#0D9488",
          600: "#0F766E",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
