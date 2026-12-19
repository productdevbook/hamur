import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  routeRules: {
    "/api/_cms/**": { rateLimit: { limit: 100, window: 60 } },
  },
}))
