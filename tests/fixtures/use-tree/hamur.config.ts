import { defineConfig } from "hamur"
import base from "./layers/base/hamur.config.ts"
import sitemap from "./modules/sitemap.ts"

export default defineConfig(() => ({
  framework: "html",
  use: [base(), sitemap({ hostname: "https://example.com" })],
}))
