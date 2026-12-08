/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: 'rgb(var(--color-brand-50) / <alpha-value>)',
          100: 'rgb(var(--color-brand-100) / <alpha-value>)',
          200: 'rgb(var(--color-brand-200) / <alpha-value>)',
          300: 'rgb(var(--color-brand-300) / <alpha-value>)',
          400: 'rgb(var(--color-brand-400) / <alpha-value>)',
          500: 'rgb(var(--color-brand-500) / <alpha-value>)',
          600: 'rgb(var(--color-brand-600) / <alpha-value>)',
          700: 'rgb(var(--color-brand-700) / <alpha-value>)',
          800: 'rgb(var(--color-brand-800) / <alpha-value>)',
        },
        ink: {
          900: '#191627',
          700: '#3C3752',
          500: '#746A83',
          400: '#746A83',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
      },
      boxShadow: {
        card: '0 6px 22px -4px rgba(99, 56, 232, 0.06), 0 2px 6px -1px rgba(25, 22, 39, 0.03)',
        hero: '0 14px 28px -6px rgba(99, 56, 232, 0.34)',
        fab: '0 8px 20px -2px rgba(99, 56, 232, 0.45)',
        phone: '0 30px 70px -15px rgba(48, 28, 117, 0.22), 0 0 0 1px rgba(255, 255, 255, 0.8)',
      },
    },
  },
  plugins: [],
};
