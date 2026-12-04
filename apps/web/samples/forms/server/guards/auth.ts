import { defineMiddleware } from "hamur/app"
import { requireUser } from "../utils/auth.ts"

export const auth = defineMiddleware<{}, { user: string }>({
  async server({ event, next }) {
    return next({ context: { user: await requireUser(event) } })
  },
  async client({ next }) {
    return next({ sendContext: { locale: navigator.language } })
  },
})
