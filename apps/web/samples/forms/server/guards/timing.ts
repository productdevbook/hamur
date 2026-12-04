import { defineMiddleware } from "hamur/app"
import { setHeader } from "hamur/server"

export const timing = defineMiddleware({
  async server({ event, next }) {
    const start = performance.now()
    try {
      return await next()
    } finally {
      setHeader(event, "x-handler-ms", String(Math.round(performance.now() - start)))
    }
  },
})
