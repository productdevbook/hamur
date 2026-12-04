import { csrf, defineHandler } from "hamur/server"
import type { CsrfOptions } from "hamur/server"

const options: CsrfOptions = { secret: process.env.CSRF_SECRET as string, secure: true }

export const csrfToken = defineHandler({
  route: "/api/csrf",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    return { token: await csrf(event, options) }
  },
})
