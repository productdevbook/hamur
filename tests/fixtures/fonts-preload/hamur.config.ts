import fonts from "@hamur/fonts"

export default {
  framework: "html",
  use: [fonts({ fallbacks: false, families: [{ name: "Gamma", preload: false }] })],
  build: { assetsInlineLimit: 100 },
}
