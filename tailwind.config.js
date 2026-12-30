const colors = require("tailwindcss/colors")

module.exports = {
  content: ["./src/**/*.{ts,tsx,html}", "!./src/**/*.test.{ts,tsx}"],
  darkMode: "class", // or 'media' or 'class'
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      black: colors.black,
      white: colors.white,
      gray: colors.neutral,
      indigo: colors.indigo,
      red: colors.red,
      yellow: colors.amber,
      blue: colors.blue,
      green: colors.green,
      purple: colors.purple,
    },
  },
  plugins: [require("@tailwindcss/forms")],
}
