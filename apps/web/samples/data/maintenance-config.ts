import { defineConfig, env } from "hamur"
import { cloudflareKV } from "hamur/storage"

export default defineConfig(() => ({
  framework: "react",
  preset: "cloudflare",
  storage: { state: cloudflareKV({ binding: "STATE" }) },
  server: { maintenance: { storage: "state" } },
  tasks: { http: { token: env("TASKS_TOKEN") } },
}))
