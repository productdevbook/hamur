import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/prices": { cache: { maxAge: 60, maxResolveTime: 10 } },
    "/report": { cache: { maxAge: 3600, maxResolveTime: 0 } },
  },
}))
