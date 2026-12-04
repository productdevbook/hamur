import { csrf, defineHandler, readBody, useSession } from "hamur/server"

const password = process.env.SESSION_PASSWORD as string
const secret = process.env.CSRF_SECRET as string

export const account = defineHandler({
  route: "/account",
  method: "*",
  raw: true,
  async handler(_, { event }) {
    const session = await useSession(event, { password })
    const token = await csrf(event, { secret, session })
    if (event.method === "GET") {
      return `<form method="post"><input type="hidden" name="_csrf" value="${token}"><button>Save</button></form>`
    }
    const form = await readBody<Record<string, string>>(event)
    return { saved: Object.keys(form ?? {}).filter((key) => key !== "_csrf") }
  },
})
