import { defineConfig } from "hamur"
import fonts from "@hamur/fonts"

export default defineConfig(({ dev }) => ({
  framework: "react",
  use: [
    fonts({
      enabled: !dev,
      processCSSVariables: true,
      fallbacks: { "sans-serif": ["Arial", "Segoe UI"] },
      families: [
        { name: "Inter", global: true },
        { name: "Material Symbols Outlined", provider: "googleicons", glyphs: "home search menu" },
        { name: "Brand", src: "#app/assets/fonts/Brand.ttf", glyphs: "Hamur 0123456789" },
      ],
    }),
  ],
}))
