import { defineConfig } from "hamur"
import sitemap from "./sitemap.ts"

export default defineConfig(() => ({
  use: [sitemap({ hostname: "https://staging.example.com" })],
}))
