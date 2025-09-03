/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#1A2B49",   // deep navy
        secondary: "#2E7D6F", // emerald
        accent: "#D4AF37",    // gold
        background: "#F5F7FA",
      },
    },
  },
  plugins: [],
}