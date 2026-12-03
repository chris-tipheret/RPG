/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        parchment: {
          50: '#FDFBF7',
          100: '#F7F3E9',
          200: '#EFE6D5',
          300: '#DFD2B7',
          400: '#CBB994',
          700: '#524334',
          800: '#382D22',
          900: '#2B2118',
        },
        obsidian: {
          950: '#0C0B0A',
          900: '#121110',
          850: '#171513',
          800: '#1C1A17',
          750: '#201D1A',
          700: '#24211D',
          650: '#302A24',
          600: '#38322B',
          500: '#4D453D',
        },
        gold: {
          300: '#E2CA8E',
          400: '#D4B468',
          500: '#C8A253',
          600: '#AC8338',
          700: '#8C6724',
        },
        crimson: {
          400: '#DC4B60',
          500: '#C23046',
          600: '#A62639',
          700: '#831929',
          800: '#64101D',
          900: '#490B15',
          950: '#2E060D',
        },
        sticky: {
          yellow: '#F3DF9A',
          yellowBorder: '#DFBF62',
          blue: '#D3E0EA',
          blueBorder: '#A9C2D4',
        }
      },
      fontFamily: {
        serif: ['var(--font-cinzel)', 'Georgia', 'serif'],
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        handwriting: ['var(--font-caveat)', 'cursive'],
      },
      boxShadow: {
        'parchment': '0 4px 20px -2px rgba(0, 0, 0, 0.45), 0 2px 6px -1px rgba(0, 0, 0, 0.3)',
        'wax-seal': '0 3px 8px rgba(166, 38, 57, 0.4), inset 0 -2px 4px rgba(0,0,0,0.4)',
        'gold-glow': '0 0 15px rgba(200, 162, 83, 0.25)',
      }
    },
  },
  plugins: [],
};
