import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import * as z from "zod"
import { getSession } from "./utils/auth.ts"

const appPath = (next: string | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : "/account")

export const logIn = defineHandler({
  input: z.object({ name: z.string("Enter a name"), next: z.string().optional() }),
  async handler({ name, next }, { event }) {
    const session = await getSession(event)
    await session.regenerate({ data: { user: name } })
    return redirect(appPath(next))
  },
})

export const logOut = defineHandler({
  async handler(_input: unknown, { event }) {
    const session = await getSession(event)
    await session.clear()
    return redirect("/login")
  },
})

export const whoami = defineHandler({
  method: "GET",
  async handler(_input: unknown, { event }) {
    const session = await getSession(event)
    return { user: session.data.user ?? null }
  },
})
