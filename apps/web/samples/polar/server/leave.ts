import { clearUserSession, requireUserSession } from "@hamur/auth/server"
import { deleteCustomer } from "@hamur/polar/server"
import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import { deleteUser } from "./users.ts"

export const deleteAccount = defineHandler({
  method: "POST",
  async handler(_, { event }) {
    const { user } = await requireUserSession(event)
    await deleteCustomer(user.id)
    await deleteUser(user.id)
    await clearUserSession(event)
    return redirect("/")
  },
})
