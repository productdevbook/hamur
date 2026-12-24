import { defineConfig } from "hamur"
import icon from "@hamur/icon"
import image from "@hamur/image"
import ogImage from "@hamur/og-image"

export default defineConfig(() => ({
  framework: "qwik",
  use: [image(), icon(), ogImage({ prerender: false, runtime: {} })],
  site: { url: "https://example.com" },
  routeRules: { "/**": { stream: false } },
  hooks: {
    "icon:collections": (collections) => {
      collections.test = {
        prefix: "test",
        icons: { dot: { body: '<circle cx="8" cy="8" r="6" fill="currentColor"/>' } },
      }
    },
  },
}))
