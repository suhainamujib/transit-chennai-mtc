import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 950: "#08162B", 900: "#0B1F3A", 800: "#14305A", 700: "#24456F", 500: "#5B7394", 300: "#A9B7CC", 100: "#E6ECF5", 50: "#F4F7FB" },
        accent: { DEFAULT: "#1D4ED8", dark: "#1E40AF", light: "#DBE7FF" },
      },
    },
  },
  plugins: [],
};
export default config;
