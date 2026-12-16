import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    fonts({
      fallbacks: false,
      families: [{ name: "Material Symbols Outlined", provider: "googleicons", glyphs: "home search" }],
    }),
  ],
  build: { assetsInlineLimit: 0 },
}))
