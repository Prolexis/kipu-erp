/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./pages/**/*.{js,jsx}", "./components/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        noche: "#12172B",
        telar: "#1B2340",
        hueso: "#F1ECDF",
        oro: "#C9A227",
        chakana: "#2E6F6E",
        alerta: "#B4453C",
        verde: "#2E8B57",
      },
      fontFamily: {
        display: ["'Spectral'", "serif"],
        sans: ["'Inter'", "sans-serif"],
      },
    },
  },
  plugins: [],
};
