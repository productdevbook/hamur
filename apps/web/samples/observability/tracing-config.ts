import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    tracing: {
      sample: 0.1,
      serviceName: "shop",
      otlp: { endpoint: "http://localhost:4318/v1/traces", headers: { authorization: "Bearer token" } },
    },
  },
}))
