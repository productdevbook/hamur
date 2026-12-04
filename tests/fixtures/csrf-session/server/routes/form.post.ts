import { csrf, useSession, defineHandler } from "hamur/server"
import { PASSWORD, SECRET } from "../utils/secrets.ts"

export const postForm = defineHandler({
  route: "/form",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const session = await useSession(event, { password: PASSWORD })
    await csrf(event, { secret: SECRET, session })
    return { ok: true, session: session.id }
  },
})
