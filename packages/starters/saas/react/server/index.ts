import { requireUser } from "@hamur/auth/middleware"
import { defineServer } from "hamur/server"

export { dashboard } from "./dashboard.ts"
export { login } from "./login.ts"

export default defineServer({ middleware: [{ route: "/dashboard/**", handler: requireUser }] })
