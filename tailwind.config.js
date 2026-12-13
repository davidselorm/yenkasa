/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ivory: {
          50: '#FDFCFA',
          100: '#FAF8F4',
          200: '#F2EDE4',
          300: '#E6DEC8',
        },
        obsidian: {
          900: '#141513',
          950: '#0A0B0A',
        },
        ghana: {
          red: '#C81E1E',
          gold: '#D99B06',
          green: '#065F46',
          emerald: '#006B3F',
          black: '#141210',
        }
      },
      scale: {
        98: '.98'
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Bricolage Grotesque', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'tactile': '0 1px 2px rgba(20, 18, 16, 0.04), 0 8px 24px -10px rgba(20, 18, 16, 0.08)',
        'tactile-hover': '0 4px 12px rgba(20, 18, 16, 0.06), 0 18px 36px -12px rgba(20, 18, 16, 0.14)',
        'dock': '0 12px 40px -12px rgba(20, 18, 16, 0.22), 0 2px 8px rgba(20, 18, 16, 0.08)',
      }
    },
  },
  plugins: [],
}
