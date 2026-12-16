import { defineConfig } from "hamur"
import base from "./layers/base/hamur.config.ts"
import sitemap from "./modules/sitemap.ts"

export default defineConfig(() => ({
  framework: "react",
  use: [base(), sitemap({ hostname: "https://example.com" })],
}))
