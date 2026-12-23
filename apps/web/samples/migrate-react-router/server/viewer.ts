import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import { getSession } from "./session.ts"

export const getViewer = defineHandler({
  method: "GET",
  async handler(_input: unknown, { event }) {
    const { data } = await getSession(event)
    if (!data.user) throw redirect("/login")
    return { user: data.user }
  },
})
