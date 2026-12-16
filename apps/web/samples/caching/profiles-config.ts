import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  server: {
    cache: {
      profiles: { blog: { maxAge: 600, staleMaxAge: 86400, clientMaxAge: 60 } },
      defaults: { maxResolveTime: 10, staleIfError: 3600 },
    },
  },
  routeRules: {
    "/blog/**": { cache: "blog" },
    "/prices": { swr: "minutes" },
  },
}))
