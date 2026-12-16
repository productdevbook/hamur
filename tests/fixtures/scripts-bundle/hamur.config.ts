import scripts from "@hamur/scripts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [
    scripts({
      registry: { plausibleAnalytics: [{ domain: "example.com" }, { trigger: "server" }] },
      globals: {
        widget: ["https://cdn.example.test/widget.js", { trigger: "server" }],
        remote: ["https://cdn.example.test/remote.js", { trigger: "server" }],
      },
      bundle: ["https://cdn.example.test/widget.js", "plausibleAnalytics"],
    }),
  ],
  app: { buildAssetsDir: "/_assets/" },
}))
