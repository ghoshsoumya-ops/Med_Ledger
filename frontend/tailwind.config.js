/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Official MedLedger 8-Colour Palette
        ivory: {
          DEFAULT: '#F6F3EB',
          50: '#FCFBF7',
          100: '#F6F3EB',
          200: '#EAE3D3',
        },
        eucalyptus: {
          50: '#F1F7F4',
          100: '#DCE9E4',
          200: '#C2DAD1',
          300: '#9FC2B6',
        },
        tealdeep: {
          DEFAULT: '#245B59',
          500: '#2E6E6B',
          600: '#245B59',
          700: '#1B4645',
          800: '#143534',
        },
        mist: {
          50: '#F1F5FA',
          100: '#DCE5F0',
          200: '#C0D1E4',
          400: '#7B9BBB',
          600: '#4F7191',
        },
        terracotta: {
          50: '#FBF1EA',
          100: '#F2D9C8',
          200: '#E5BEA4',
          500: '#B87654',
          700: '#874D32',
        },
        champagne: {
          50: '#F7F2E2',
          100: '#E8DDBB',
          200: '#D6C493',
          500: '#9C8549',
        },
        charcoal: {
          DEFAULT: '#29343B',
          600: '#47555E',
          700: '#37444D',
          800: '#29343B',
          900: '#1D262B',
        },
        // Back-compat semantic aliases mapped strictly into the official palette
        sage: {
          50: '#F1F7F4',
          100: '#DCE9E4',
          200: '#C9DFD7',
          300: '#A9C8BC',
          600: '#4C6F62',
        },
        moss: {
          50: '#EDF3EF',
          500: '#436350',
          600: '#3A5746',
          700: '#344B3D',
          800: '#25382D',
          900: '#192920',
        },
        cream: {
          DEFAULT: '#F6F3EB',
          soft: '#FBF8F1',
        },
        peach: {
          50: '#FBF1EA',
          100: '#F2D9C8',
          200: '#E5BEA4',
        },
        navy: {
          DEFAULT: '#29343B',
          50: '#F1F5FA',
          100: '#DCE5F0',
          200: '#C0D1E4',
          700: '#344B3D',
          800: '#29343B',
          900: '#1D262B',
          950: '#141B1F',
        },
        medical: {
          blue: '#245B59',
          'blue-dark': '#1B4645',
          'blue-soft': '#DCE5F0',
          teal: '#245B59',
          'teal-dark': '#1B4645',
          'teal-soft': '#DCE9E4',
          bg: '#F6F3EB',
          surface: '#FCFBF7',
          border: '#C9DFD7',
          muted: '#47555E',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        bengali: ['"Noto Sans Bengali"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 28px -12px rgba(41, 52, 59, 0.12)',
        elevated: '0 18px 42px -18px rgba(36, 91, 89, 0.22)',
        glow: '0 12px 32px -10px rgba(36, 91, 89, 0.28)',
        'moss-soft': '0 16px 40px -18px rgba(52, 75, 61, 0.22)',
      },
      backgroundImage: {
        'ml-hero-gradient': 'linear-gradient(135deg, #F6F3EB 0%, #DCE5F0 52%, #DCE9E4 100%)',
        'ml-brand-gradient': 'linear-gradient(135deg, #344B3D 0%, #245B59 60%, #4F7191 100%)',
        'ml-cta-gradient': 'linear-gradient(135deg, #245B59 0%, #2E6E6B 100%)',
        'ml-landing-gradient': 'linear-gradient(145deg, #F6F3EB 0%, #DCE9E4 48%, #DCE5F0 100%)',
        'ml-moss-gradient': 'linear-gradient(135deg, #344B3D 0%, #245B59 100%)',
      },
    },
  },
  plugins: [],
};
