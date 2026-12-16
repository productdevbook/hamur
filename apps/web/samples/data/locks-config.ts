import { defineConfig, env } from "hamur"
import { redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  preset: "bun",
  storage: { locks: redis({ url: env("REDIS_URL") }) },
}))
