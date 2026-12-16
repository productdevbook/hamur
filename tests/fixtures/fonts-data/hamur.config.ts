import fonts from "@hamur/fonts"

export default {
  framework: "html",
  use: [
    fonts({
      fallbacks: false,
      families: [{ name: "Material Symbols Outlined", provider: "googleicons", glyphs: "home search" }],
    }),
  ],
  build: { assetsInlineLimit: 0 },
}
