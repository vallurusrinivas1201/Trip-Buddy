/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        beige: {
          50: '#FAF9F6',   // Off-white secondary background
          100: '#F5F0E8',  // Warm beige primary background
          200: '#EBE4D8',  // Soft tint
          300: '#E5DED2',  // Soft beige border
          400: '#D8CFC0',
        },
        charcoal: {
          DEFAULT: '#292824', // Primary dark text
          muted: '#77736B',   // Secondary gray-brown text
          light: '#4E4B44',
        },
        sage: {
          50: '#F4F6F2',
          100: '#E8ECE4',
          200: '#D1DAC8',
          300: '#B4C3A9',
          DEFAULT: '#78866B', // Muted olive / elegant sage accent
          hover: '#667459',
          dark: '#525D47',
        },
        earth: {
          DEFAULT: '#3E3A35',
          dark: '#292824',
        },
        travel: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9', // Ocean blue
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
        sunset: {
          50: '#fff7ed',
          100: '#ffedd5',
          200: '#fed7aa',
          300: '#fdba74',
          400: '#fb923c',
          500: '#f97316', // Sunset orange
          600: '#ea580c',
          700: '#c2410c',
        },
        emerald: {
          DEFAULT: '#10b981',
          dark: '#047857',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      }
    },
  },
  plugins: [],
}
