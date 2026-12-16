import fonts from "@hamur/fonts"

export default {
  framework: "html",
  use: [fonts()],
  build: { assetsInlineLimit: 0 },
}
