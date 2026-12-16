import { defineConfig } from "hamur"
import scripts from "@hamur/scripts"

export default defineConfig(() => ({
  framework: "react",
  use: [
    scripts({
      registry: {
        plausibleAnalytics: { domain: "example.com" },
        googleAnalytics: [{ id: "G-ABCDEF1234" }, { trigger: "manual" }],
      },
      globals: { support: "https://cdn.example.com/widget.js" },
      defaultScriptOptions: { trigger: "client", warmupStrategy: "preload" },
      debug: false,
    }),
  ],
}))
