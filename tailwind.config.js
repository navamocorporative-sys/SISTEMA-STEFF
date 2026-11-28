/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f4f3ff',
          100: '#e9e8fe',
          200: '#d6d3fd',
          300: '#b7b3fb',
          400: '#928cf8',
          500: '#706af4',
          600: '#5b52e9',
          700: '#4a40d1',
          800: '#2f2a8a',
          900: '#1b1840',
          950: '#100e28',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(27,24,64,0.06), 0 1px 3px rgba(27,24,64,0.08)',
      },
    },
  },
  plugins: [],
}
