import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    requestLog: { query: false, assets: false, skip: ["/healthz", "/api/ping"] },
  },
}))
