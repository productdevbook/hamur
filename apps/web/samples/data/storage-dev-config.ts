import { defineConfig, env } from "hamur"
import { fs, redis } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  storage: { data: redis({ url: env("REDIS_URL") }) },
  devStorage: { data: fs({ base: ".data/kv" }) },
}))
