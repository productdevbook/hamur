import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: { tracing: { serviceName: "observability" }, logOtlp: true },
}))
