/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0e1318",
        panel: "#151c24",
        rule: "#26303b",
        paper: "#e9e4d8",
        mute: "#8e99a6",
        gold: "#d8b46a",
        teal: "#5fb3a6",
        up: "#4fb286",
        down: "#e0605e",
      },
      fontFamily: {
        serif: ['"Source Serif 4"', "Georgia", "serif"],
        sans: ['"IBM Plex Sans"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
