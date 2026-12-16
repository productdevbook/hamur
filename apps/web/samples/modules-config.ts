import { defineConfig } from "hamur"
import sitemap from "./modules/sitemap.ts"

export default defineConfig(() => ({
  framework: "react",
  use: [sitemap({ hostname: "https://example.com" })],
}))
