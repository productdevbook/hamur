import pwa from "@hamur/pwa"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  use: [pwa({ icons: { source: "app/icon.png" } })],
  serviceWorker: { generate: "precache" },
  app: {
    manifest: {
      name: "PWA Fixture",
      short_name: "PWA",
      id: "/",
      start_url: "/",
      theme_color: "#102030",
      background_color: "#ffffff",
    },
  },
}))
