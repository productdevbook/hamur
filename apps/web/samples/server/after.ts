import { after, defineHandler, onDispose, useEvent, useLogger } from "hamur/server"

export const signup = defineHandler({
  route: "/api/signup",
  method: "POST",
  raw: true,
  handler(_, { event }) {
    after(event, async () => {
      await fetch("https://analytics.example.com/events", {
        method: "POST",
        body: JSON.stringify({ path: useEvent().url.pathname }),
      })
    })
    onDispose(event, (reason) => {
      if (reason !== undefined) useLogger(event).warn("the client left before the answer was sent")
    })
    return { ok: true }
  },
})
