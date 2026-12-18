/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: {
          DEFAULT: '#FAF9F5',
          50: '#FDFCF9',
          100: '#FAF9F5',
          200: '#F2EFE6',
        },
        sage: {
          50: '#F3F7F3',
          100: '#E5EDE5',
          200: '#D0DFD1',
          300: '#ADC7AF',
          600: '#3D6B54',
          700: '#2A503E',
        },
        forest: {
          DEFAULT: '#133A2A',
          700: '#1B4D38',
          800: '#133A2A',
          900: '#0C261B',
          950: '#071710',
        },
        terracotta: {
          DEFAULT: '#C86D44',
          50: '#FDF2EC',
          100: '#FAE0D2',
          500: '#C86D44',
          600: '#B35A33',
        },
        navy: {
          DEFAULT: '#133A2A',
          800: '#133A2A',
          900: '#0C261B',
        },
        medical: {
          blue: '#1F6E65',
          teal: '#0D9488',
          bg: '#FAF9F5',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        bengali: ['"Noto Sans Bengali"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(19, 58, 42, 0.12)',
        elevated: '0 18px 45px -18px rgba(19, 58, 42, 0.18)',
      },
    },
  },
  plugins: [],
};
