import { defineHandler, useSession } from "hamur/server"

export const token = defineHandler({
  route: "/api/token",
  method: "POST",
  async handler({ name }: { name: string }, { event }) {
    const session = await useSession<{ user?: string }>(event, { header: "x-session", maxAge: 60 * 60 })
    await session.update({ user: name })
    return { ok: true }
  },
})
