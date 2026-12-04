import { requireUser } from "@hamur/auth/middleware"
import { defineServer } from "hamur/server"
import { requireAdmin } from "./guards.ts"

export { listUsers } from "./admin.ts"
export { login, register } from "./login.ts"
export { logout } from "./logout.ts"

export default defineServer({
  middleware: [
    { route: "/account/**", handler: requireUser },
    { route: "/admin/**", handler: requireUser },
    { route: "/admin/**", handler: requireAdmin },
  ],
})
