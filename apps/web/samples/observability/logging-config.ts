import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: {
    logLevel: "info",
    logFormat: "json",
    logRedact: ["ssn", "card_number"],
    requestIdHeader: "x-request-id",
    trustProxy: true,
  },
}))
