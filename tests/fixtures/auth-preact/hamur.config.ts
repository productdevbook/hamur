import auth from "@hamur/auth"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "preact",
  use: [auth()],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}))
