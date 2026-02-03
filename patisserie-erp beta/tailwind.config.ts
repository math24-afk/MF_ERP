import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          950: "#2a0004",
          900: "#3a0006",
          800: "#52000a",
          700: "#6a000d",
          600: "#820011",
        },
      },
      borderRadius: { xl2: "1.25rem" },
      boxShadow: { soft: "0 10px 30px rgba(0,0,0,0.25)" },
    },
  },
  plugins: [],
} satisfies Config;
