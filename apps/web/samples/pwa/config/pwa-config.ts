import { defineConfig } from "hamur"
import pwa from "@hamur/pwa"

export default defineConfig({
  framework: "react",
  modules: [pwa],
  app: {
    manifest: { name: "Todo", short_name: "Todo", theme_color: "#102030", background_color: "#ffffff" },
  },
  pwa: {
    registerType: "prompt",
    icons: { source: "app/pwa-icon.png", maskable: "app/pwa-maskable.png", sizes: [192, 512], apple: true },
  },
  serviceWorker: { generate: "precache" },
})
