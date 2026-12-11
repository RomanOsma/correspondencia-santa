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
        christmas: {
          red: '#C41E3A',
          darkred: '#8B0000',
          green: '#165B33',
          darkgreen: '#0B2B18',
          gold: '#D4AF37',
          warmcream: '#FDFBF7',
          parchment: '#F4E8C1',
          holly: '#2F5233',
          night: '#0C192E'
        }
      },
      fontFamily: {
        serif: ['Georgia', 'Cambria', 'serif'],
      }
    },
  },
  plugins: [],
}
