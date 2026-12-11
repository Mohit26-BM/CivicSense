/** @type {import('tailwindcss').Config} */
// Look: Indian street signage. Asphalt ink, signal yellow, highway-sign green.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#16181b",
        paper: "#f5f1e6",
        signal: { DEFAULT: "#ffc400", dark: "#e0a800" },
        primary: {
          50: "#e8f3ec",
          100: "#cde6d8",
          500: "#12875a",
          600: "#0b6b45",
          700: "#085436",
        },
      },
      fontFamily: {
        sans: ["Barlow", "system-ui", "sans-serif"],
        display: ["'Barlow Condensed'", "Barlow", "sans-serif"],
      },
      boxShadow: {
        sign: "3px 3px 0 0 #16181b",
        "sign-sm": "2px 2px 0 0 #16181b",
      },
    },
  },
  plugins: [],
};
