import { defineConfig, env } from "hamur"
import { redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: {
    sessions: redis({ url: env("REDIS_URL"), encrypt: env("STORAGE_KEY") }),
  },
}))
