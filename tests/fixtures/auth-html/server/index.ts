import { requireUser } from "@hamur/auth/middleware"
import { defineServer } from "hamur/server"

export { login } from "./routes/login.post.ts"
export { passkeyLogin, passkeyRegister } from "./passkey.ts"

export default defineServer({ middleware: [{ route: "/admin/**", handler: requireUser }] })
