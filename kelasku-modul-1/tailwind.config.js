/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./src/app/**/*.{js,jsx,mdx}",
    "./src/modules/**/*.{js,jsx,mdx}",
    "./src/components/**/*.{js,jsx,mdx}"
  ],
  theme: {
    extend: {}
  },
  plugins: []
};
