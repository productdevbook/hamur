import { defineHandler, sendRedirect, useSession } from "hamur/server"

type Flash = { notice: string }

export const save = defineHandler({
  route: "/settings/save",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const session = await useSession<{}, Flash>(event)
    await session.flash("notice", "Settings saved")
    return sendRedirect(event, "/settings", 303)
  },
})

export const notice = defineHandler({
  method: "GET",
  async handler(_, { event }) {
    const session = await useSession<{}, Flash>(event)
    return { notice: (await session.consumeFlash("notice")) ?? null }
  },
})
