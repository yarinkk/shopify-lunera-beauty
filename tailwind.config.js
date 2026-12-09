
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './layout/**/*.liquid',
    './templates/**/*.{liquid,json}',
    './sections/**/*.liquid',
    './snippets/**/*.liquid',
    './blocks/**/*.liquid',
    './assets/**/*.js',
  ],

  prefix: 'tw-',
  safelist: Array.from({ length: 26 }, (_, i) => i * 4).flatMap(n => [`tw-pt-section-${n}`, `tw-pb-section-${n}`]),

  darkMode: 'class',

  corePlugins: {
    preflight: false,
  },

  theme: {
    extend: {
      spacing: Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`section-${i * 4}`, `${i * 4}px`])),
      maxWidth: {
        '130': '130px',
        'page': '1200px',
      },

      colors: {
        lunera: {
          DEFAULT: '#b88d7d',
          light: '#f8f3ef',
          dark: '#211b19',
          muted: '#81736d',
          border: '#e8dfda',
        },
      },
    },
  },

  plugins: [],
};
