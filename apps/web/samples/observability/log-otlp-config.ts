import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    tracing: true,
    logOtlp: { endpoint: "http://localhost:4318/v1/logs", batch: 256, headers: { authorization: "Bearer token" } },
  },
}))
