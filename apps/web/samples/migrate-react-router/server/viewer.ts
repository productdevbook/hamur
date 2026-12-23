import { redirect } from "hamur/app"
import { defineHandler, getCookie } from "hamur/server"

export const getViewer = defineHandler({
  method: "GET",
  handler(_input: unknown, { event }) {
    const user = getCookie(event, "user")
    if (!user) throw redirect("/login")
    return { user }
  },
})
