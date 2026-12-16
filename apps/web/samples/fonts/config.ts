import { defineConfig } from "hamur"
import fonts from "@hamur/fonts"

export default defineConfig(() => ({
  framework: "react",
  use: [
    fonts({
      defaults: { weights: [400, 700], subsets: ["latin"] },
      families: [
        { name: "Inter", weights: ["100 900"], preload: true },
        { name: "Fira Code", provider: "bunny", weights: [400] },
        { name: "Brand", src: "#app/assets/fonts/Brand.woff2", weights: [600] },
      ],
    }),
  ],
}))
