import fonts from "@hamur/fonts"

export default {
  framework: "html",
  modules: [fonts],
  build: { assetsInlineLimit: 0 },
  fonts: {
    fallbacks: false,
    families: [{ name: "Material Symbols Outlined", provider: "googleicons", glyphs: "home search" }],
  },
}
