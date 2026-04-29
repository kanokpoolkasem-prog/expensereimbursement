/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,js,ts}'],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: '#B6CEB4',
          mint: '#D9E9CF',
          text: '#616161'
        }
      }
    }
  },
  plugins: []
};
