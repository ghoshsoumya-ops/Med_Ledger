/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#102A43',
          50: '#F0F4F8',
          100: '#D9E2EC',
          200: '#BCCCDC',
          700: '#243B53',
          800: '#102A43',
          900: '#0B1F33',
          950: '#071523',
        },
        medical: {
          blue: '#2563EB',
          'blue-dark': '#1D4ED8',
          'blue-soft': '#EFF6FF',
          teal: '#0D9488',
          'teal-dark': '#0F766E',
          'teal-soft': '#F0FDFA',
          bg: '#F7F9FC',
          surface: '#FFFFFF',
          border: '#E2E8F0',
          muted: '#64748B',
        },
        ivory: {
          DEFAULT: '#F5F1E8',
          50: '#FDFBF7',
          100: '#F5F1E8',
          200: '#EAE2D3',
        },
        sage: {
          50: '#F2F6F1',
          100: '#E6EFE5',
          200: '#DCE8DC',
          300: '#C4D7C3',
          600: '#567562',
        },
        moss: {
          50: '#EDF3EE',
          500: '#496E58',
          600: '#3D5C4A',
          700: '#344B3D',
          800: '#25382D',
          900: '#192920',
        },
        cream: {
          DEFAULT: '#F4EDE2',
          soft: '#F9F3EA',
        },
        peach: {
          50: '#FCF3EA',
          100: '#F4DCC7',
          200: '#EBC9AC',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        bengali: ['"Noto Sans Bengali"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 28px -12px rgba(16, 42, 67, 0.12)',
        elevated: '0 18px 42px -18px rgba(16, 42, 67, 0.2)',
        glow: '0 12px 32px -10px rgba(37, 99, 235, 0.24)',
        'moss-soft': '0 16px 40px -18px rgba(47, 79, 62, 0.22)',
      },
      backgroundImage: {
        'ml-hero-gradient': 'linear-gradient(135deg, #F8FAFC 0%, #EFF6FF 48%, #F0FDFA 100%)',
        'ml-brand-gradient': 'linear-gradient(135deg, #102A43 0%, #1D4ED8 55%, #0D9488 100%)',
        'ml-cta-gradient': 'linear-gradient(135deg, #1D4ED8 0%, #0D9488 100%)',
        'ml-landing-gradient': 'linear-gradient(145deg, #FAF8F3 0%, #F4EFE4 48%, #EBF1EA 100%)',
        'ml-moss-gradient': 'linear-gradient(135deg, #2F4F3E 0%, #3B624D 100%)',
      },
    },
  },
  plugins: [],
};
