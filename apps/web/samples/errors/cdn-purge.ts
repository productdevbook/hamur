import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "vercel",
  server: { cdnPurge: { vercel: { projectId: "prj_example", token: env("VERCEL_PURGE_TOKEN") } } },
}))
