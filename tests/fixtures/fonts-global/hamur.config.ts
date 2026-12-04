import fonts from "@hamur/fonts"

export default {
  framework: "html",
  modules: [fonts],
  build: { assetsInlineLimit: 0 },
  fonts: {
    fallbacks: false,
    families: [
      {
        name: "Alpha",
        global: true,
        display: "optional",
        unicodeRange: "U+0000-00FF",
        stretch: "75% 125%",
        featureSettings: '"liga" 0',
        variationSettings: '"wght" 400',
      },
    ],
  },
}
