import scripts from "@hamur/scripts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [scripts({ registry: { plausibleAnalytics: { domain: "example.com" } } })],
}))
