import auth from "@hamur/auth"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "solid",
  use: [auth()],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}))
