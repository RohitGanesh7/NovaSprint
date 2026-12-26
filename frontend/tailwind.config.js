/** @type {import('tailwindcss').Config} */

// One place for the look of the whole app. To change the accent colour, edit `brand`.
const brand = {
  50: '#E9F2FF', 100: '#CCE0FF', 200: '#85B8FF', 300: '#579DFF', 400: '#388BFF',
  500: '#1D7AFC', 600: '#0C66E4', 700: '#0055CC', 800: '#09326C', 900: '#082145',
};

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand,
        // Neutral greys with a slight blue tint.
        slate: {
          50: '#F7F8F9', 100: '#F1F2F4', 200: '#DCDFE4', 300: '#B3B9C4', 400: '#8590A2',
          500: '#626F86', 600: '#44546F', 700: '#2C3E5D', 800: '#22304A', 900: '#172B4D', 950: '#091E42',
        },
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Inter', 'Roboto', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
      // Flatter and calmer than the Tailwind defaults.
      borderRadius: { lg: '4px', xl: '6px', '2xl': '8px', '3xl': '10px' },
      fontWeight: { bold: '600', extrabold: '600', black: '650' },
      letterSpacing: { tighter: '0', tight: '-0.005em', wide: '0.01em', wider: '0.02em', widest: '0.03em' },
      boxShadow: {
        sm: '0 1px 1px rgba(9,30,66,0.08)',
        DEFAULT: '0 1px 2px rgba(9,30,66,0.12)',
        md: '0 1px 2px rgba(9,30,66,0.12)',
        lg: '0 1px 3px rgba(9,30,66,0.14)',
        xl: '0 8px 24px rgba(9,30,66,0.16)',
        '2xl': '0 12px 32px rgba(9,30,66,0.20)',
      },
    },
  },
  plugins: [],
}
