import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    metrics: {
      interval: 30000,
      otlp: { endpoint: "http://localhost:4318/v1/metrics", headers: { authorization: "Bearer token" } },
    },
  },
}))
