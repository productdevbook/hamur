import { defineConfig, env } from "hamur"
import { redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  runtimeConfig: {
    apiSecret: env("API_KEY"),
    public: { analyticsId: env("GA_ID"), apiBase: "/api" },
  },
  storage: { cache: redis({ url: env("REDIS_URL") }) },
}))
