import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [fonts({ fallbacks: false, families: [{ name: "Gamma", preload: false }] })],
  build: { assetsInlineLimit: 100 },
}))
