import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  app: { hydrate: "islands" },
  use: [fonts({ fallbacks: false, families: [{ name: "Alpha", global: true }] })],
  build: { assetsInlineLimit: 0 },
}))
