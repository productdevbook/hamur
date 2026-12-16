import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/feed.xml": { cache: { maxAge: 600, staleMaxAge: 3600, streamFill: true } },
  },
}))
