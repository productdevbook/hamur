import { defineServer } from "hamur/server"
import { admin, securityHeaders, session } from "./middleware.ts"
import { reporting } from "./plugins.ts"

export default defineServer({
  plugins: [reporting],
  middleware: [session, securityHeaders, { route: "/admin/**", handler: admin }],
})
