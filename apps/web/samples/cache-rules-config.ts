import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  routeRules: {
    "/blog/**": { swr: 600 },
    "/pricing": { cache: { maxAge: 60, staleMaxAge: 3600 } },
  },
}))
