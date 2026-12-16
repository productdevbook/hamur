import auth from "@hamur/auth"
import { memory } from "hamur/storage"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [auth()],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
  server: { allowedHosts: ["localhost"] },
  storage: { session: memory() },
}))
