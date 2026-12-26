/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        /* ── Official MedLedger 2.0 Earthy Botanical 5-Color Palette ── */
        linen: {
          50: '#F7F3EC',
          100: '#EDE5D8', // Official Linen Cream
          DEFAULT: '#EDE5D8',
          200: '#E3D7C5',
          300: '#D8C8B4',
        },
        beige: {
          100: '#EDE5D8',
          200: '#E2D4C2',
          300: '#D8C8B4', // Official Warm Beige
          DEFAULT: '#D8C8B4',
          400: '#C5B39C',
          500: '#B09D85',
        },
        taupe: {
          100: '#EAE3DA',
          200: '#D2C7B8',
          300: '#BAA995',
          400: '#A99A86',
          500: '#9B8D7A', // Official Mushroom Taupe
          DEFAULT: '#9B8D7A',
          600: '#7D705F',
          700: '#625749',
          800: '#494035',
          900: '#332C24',
        },
        olive: {
          50: '#EEF1EA',
          100: '#DCE2D6',
          200: '#C3CCB8',
          300: '#A4B297',
          400: '#88977A',
          500: '#6E7C61', // Official Olive Sage
          DEFAULT: '#6E7C61',
          600: '#5A664F',
          700: '#47513E',
          800: '#363E2F',
          900: '#252B20',
        },
        forest: {
          50: '#E6ECE7',
          100: '#C7D3CA',
          200: '#9CB0A1',
          300: '#708877',
          400: '#4B6756',
          500: '#2F4A3A', // Official Forest Green
          DEFAULT: '#2F4A3A',
          600: '#253C2E',
          700: '#1D3025',
          800: '#16251C',
          900: '#111D16',
          950: '#0B140F',
        },

        /* ── Complementary Rich Natural & Metallic Accents ── */
        gold: {
          100: '#F3E8CE',
          200: '#E7D3A3',
          300: '#D6B878', // Champagne Gold
          DEFAULT: '#D6B878',
          400: '#C7A562',
          500: '#B89555', // Antique Gold
          600: '#9C7B43',
          700: '#8F7045', // Warm Bronze
          800: '#6E5532',
        },
        bronze: {
          DEFAULT: '#8F7045',
          light: '#B89555',
          dark: '#624B2B',
        },
        terracotta: {
          50: '#F6E8E2',
          100: '#ECCFC3',
          300: '#CF9A85',
          500: '#B87962', // Muted Terracotta
          DEFAULT: '#B87962',
          700: '#8D5642',
        },
        mossrich: {
          DEFAULT: '#566A42',
          deep: '#414D2F',
        },

        /* ── Harmonized Aliases (strictly derived from the 5 official colors) ── */
        ivory: {
          DEFAULT: '#EDE5D8',
          50: '#F7F3EC',
          100: '#EDE5D8',
          200: '#E2D4C2',
        },
        cream: {
          DEFAULT: '#EDE5D8',
          soft: '#F5EFE5',
        },
        sage: {
          50: '#EEF1EA',
          100: '#DCE2D6',
          200: '#C6D0BA',
          300: '#A4B297',
          600: '#6E7C61',
        },
        moss: {
          50: '#E6ECE7',
          500: '#6E7C61',
          600: '#4B6756',
          700: '#2F4A3A',
          800: '#21362A',
          900: '#16251C',
        },
        peach: {
          50: '#F2E9DC',
          100: '#D8C8B4',
          200: '#C5B39C',
        },
        navy: {
          DEFAULT: '#2F4A3A',
          50: '#F5EFE5',
          100: '#E2D4C2',
          200: '#D8C8B4',
          700: '#47513E',
          800: '#2F4A3A',
          900: '#1D3025',
          950: '#111D16',
        },
        medical: {
          blue: '#6E7C61',
          'blue-dark': '#2F4A3A',
          'blue-soft': '#EEF1EA',
          teal: '#6E7C61',
          'teal-dark': '#2F4A3A',
          'teal-soft': '#E6ECE7',
          bg: '#EDE5D8',
          surface: '#F7F3EC',
          border: '#C6B49D',
          muted: '#625749',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', '"Noto Sans Bengali"', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        bengali: ['"Noto Sans Bengali"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 30px -14px rgba(47, 74, 58, 0.16)',
        elevated: '0 20px 46px -18px rgba(47, 74, 58, 0.24)',
        glow: '0 14px 36px -10px rgba(110, 124, 97, 0.34)',
        'moss-soft': '0 18px 42px -18px rgba(47, 74, 58, 0.28)',
        'taupe-depth': '0 16px 38px -18px rgba(155, 141, 122, 0.34)',
      },
      backgroundImage: {
        'ml-hero-gradient': 'linear-gradient(135deg, #EDE5D8 0%, #D8C8B4 48%, #DCE2D6 100%)',
        'ml-brand-gradient': 'linear-gradient(135deg, #2F4A3A 0%, #4B6756 52%, #6E7C61 100%)',
        'ml-cta-gradient': 'linear-gradient(135deg, #2F4A3A 0%, #6E7C61 100%)',
        'ml-landing-gradient': 'linear-gradient(145deg, #EDE5D8 0%, #E2D4C2 46%, #DCE2D6 100%)',
        'ml-moss-gradient': 'linear-gradient(135deg, #2F4A3A 0%, #6E7C61 100%)',
      },
    },
  },
  plugins: [],
};
