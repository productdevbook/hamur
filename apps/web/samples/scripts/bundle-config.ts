import { defineConfig } from "hamur"
import scripts from "@hamur/scripts"

export default defineConfig(() => ({
  framework: "react",
  use: [
    scripts({
      registry: { plausibleAnalytics: { domain: "example.com" } },
      bundle: ["plausibleAnalytics", "https://cdn.example.com/widget.js"],
      bundleFallback: false,
    }),
  ],
}))
