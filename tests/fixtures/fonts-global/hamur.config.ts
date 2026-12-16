import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    fonts({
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
    }),
  ],
  build: { assetsInlineLimit: 0 },
}))
