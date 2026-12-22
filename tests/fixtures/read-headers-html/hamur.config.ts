import { defineConfig } from "hamur"

const shared = { headers: { "cache-control": "public, max-age=60" } }

export default defineConfig(() => ({
  framework: "html",
  routeRules: { "/ruled": shared, "/late": { ...shared, stream: true } },
}))
