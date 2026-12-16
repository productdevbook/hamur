import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [fonts()],
  build: { assetsInlineLimit: 0 },
}))
