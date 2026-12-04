import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import { getSession } from "./utils/auth.ts"
import { schema } from "./utils/schema.ts"

const login = schema<{ name: string; next?: string }>(
  {
    type: "object",
    properties: { name: { type: "string", minLength: 1 }, next: { type: "string" } },
    required: ["name"],
  },
  (value) => {
    const { name, next } = value as { name?: unknown; next?: unknown }
    if (typeof name !== "string" || !name) return { issues: [{ message: "Enter a name", path: ["name"] }] }
    return { value: typeof next === "string" ? { name, next } : { name } }
  },
)

const appPath = (next: string | undefined) => (next && /^\/(?![/\\])/.test(next) ? next : "/account")

export const logIn = defineHandler({
  input: login,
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
