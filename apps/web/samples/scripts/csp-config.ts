import { defineConfig } from "hamur"
import scripts from "@hamur/scripts"

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: { registry: { googleAnalytics: { id: "G-ABCDEF1234" } } },
  server: {
    csp: {
      mode: "auto",
      directives: {
        "script-src": ["'self'", "https://www.googletagmanager.com"],
        "connect-src": ["'self'", "https://www.google-analytics.com", "https://region1.google-analytics.com"],
      },
    },
  },
})
