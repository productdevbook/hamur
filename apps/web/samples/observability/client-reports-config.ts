import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    tracing: true,
    clientReports: { errors: true, vitals: 0.1, maxPerPage: 10, traces: true },
  },
}))
