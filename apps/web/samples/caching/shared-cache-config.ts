import { defineConfig, env } from "hamur"
import { redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  preset: "node",
  storage: {
    cache: redis({ url: env("REDIS_URL") }),
  },
  routeRules: {
    "/blog/**": { isr: 600, cache: { tags: ["posts"] } },
  },
}))
