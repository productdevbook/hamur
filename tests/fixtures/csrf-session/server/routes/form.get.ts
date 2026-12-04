import { csrf, useSession, defineHandler } from "hamur/server"
import { PASSWORD, SECRET } from "../utils/secrets.ts"

export const getForm = defineHandler({
  route: "/form",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const session = await useSession(event, { password: PASSWORD })
    const token = await csrf(event, { secret: SECRET, session })
    await session.update({ visits: Number(session.data.visits ?? 0) + 1 })
    return `<form method="post" action="/form"><input type="hidden" name="_csrf" value="${token}"><button>Send</button></form>`
  },
})
