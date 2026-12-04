import fonts from "@hamur/fonts"

export default {
  framework: "html",
  modules: [fonts],
  build: { assetsInlineLimit: 100 },
  fonts: { fallbacks: false, families: [{ name: "Gamma", preload: false }] },
}
