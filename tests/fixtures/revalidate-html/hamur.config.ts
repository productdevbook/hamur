import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  server: { revalidate: { token: env("REVALIDATE_TOKEN") } },
  routeRules: { "/blog/**": { swr: 3600 } },
}))
