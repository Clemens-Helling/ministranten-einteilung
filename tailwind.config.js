// Entspricht der bisherigen Tailwind-CDN-Konfiguration aus theme.js.
// Die Farben kommen aus CSS-Variablen (Akzent nach Kirchenjahr, Sandstein-Töne).
const accent = (step) => `rgb(var(--a${step}) / <alpha-value>)`;
const sl = (step) => `rgb(var(--s${step}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './mini.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'Times New Roman', 'serif'],
      },
      colors: {
        brand: { 50: accent(50), 100: accent(100), 500: accent(500), 600: accent(600), 700: accent(700) },
        slate: {
          50: sl(50), 100: sl(100), 200: sl(200), 300: sl(300), 400: sl(400),
          500: sl(500), 600: sl(600), 700: sl(700), 800: sl(800), 900: sl(900),
        },
      },
    },
  },
  plugins: [],
};
