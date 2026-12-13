/** AI Meme Generator v1.11.0 | tailwind.config.js */
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{html,ts}'],
  theme: {
    extend: {
      fontFamily: {
        inter: ['Inter', 'sans-serif'],
        anton: ['Anton', 'sans-serif'],
        impact: ['Impact', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
