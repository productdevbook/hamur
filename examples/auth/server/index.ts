import { requireUser } from "@hamur/auth/middleware"
import { defineServer } from "hamur/server"

export { githubLogin } from "./github.ts"
export { login } from "./login.ts"
export { passkeyLogin, passkeyRegister } from "./passkey.ts"
export { profile } from "./profile.ts"
export { register } from "./register.ts"

export default defineServer({ middleware: [{ route: "/account/**", handler: requireUser }] })
