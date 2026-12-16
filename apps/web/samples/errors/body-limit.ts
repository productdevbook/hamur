import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/upload/**": { bodyLimit: 4_000_000, timeout: 20 },
  },
}))
