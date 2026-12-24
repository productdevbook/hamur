import { clearUserSession, setUserSession } from "@hamur/auth/server"
import { redirect } from "hamur/app"
import { createError, defineHandler, std } from "hamur/server"
import { attempts } from "./attempts.ts"
import { checkPassword } from "./users.ts"

export const logIn = defineHandler({
  method: "POST",
  middleware: [attempts],
  input: std.object({ email: std.string({ min: 1 }), password: std.string({ min: 1 }) }),
  async handler({ email, password }, { event }) {
    const user = await checkPassword(email, password)
    if (!user) throw createError({ status: 401, message: "Wrong email or password" })
    await setUserSession(event, { user })
    return redirect("/pricing")
  },
})

export const logOut = defineHandler({
  method: "POST",
  async handler(_, { event }) {
    await clearUserSession(event)
    return redirect("/")
  },
})
