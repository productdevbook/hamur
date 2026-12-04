import { createError, defineHandler, useSession } from "hamur/server"

const password = process.env.SESSION_PASSWORD as string

const nameInput = {
  "~standard": {
    version: 1 as const,
    vendor: "docs",
    validate: (value: unknown) => {
      const name = (value as { name?: unknown } | undefined)?.name
      return typeof name === "string" && name
        ? { value: { name } }
        : { issues: [{ message: "name is required", path: ["name"] }] }
    },
  },
}

export const login = defineHandler({
  route: "/api/login",
  method: "POST",
  input: nameInput,
  async handler({ name }: { name: string }, { event }) {
    if (name.length > 64) throw createError({ status: 400, message: "name is too long" })
    const session = await useSession(event, { password, maxAge: 60 * 60 * 24 * 7 })
    await session.regenerate()
    await session.update({ user: name })
    return { id: session.id }
  },
})
