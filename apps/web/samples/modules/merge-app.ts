import { defineConfig } from "hamur"
import layer from "./merge-layer.ts"
import sitemap from "./sitemap.ts"

export default defineConfig(() => ({
  framework: "react",
  use: [layer(), sitemap({ hostname: "https://example.com" })],
}))
