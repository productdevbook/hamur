import auth from "@hamur/auth"
import { memory } from "hamur/storage"

export default {
  framework: "react",
  modules: [auth],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
  server: { allowedHosts: ["localhost"] },
  storage: { session: memory() },
}
