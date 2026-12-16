import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    metrics: { interval: 30000, prometheus: { path: "/_hamur/metrics" } },
  },
}))
