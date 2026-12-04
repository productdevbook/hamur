import { requireUser } from "@hamur/auth/middleware"
import { defineServer } from "hamur/server"
import { requireAdmin } from "./guards.ts"

export { listUsers } from "./admin.ts"

export default defineServer({ handlerMiddleware: [requireUser, requireAdmin] })
