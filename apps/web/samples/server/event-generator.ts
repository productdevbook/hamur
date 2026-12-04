import { createEventStream, defineHandler, getRequestHeader } from "hamur/server"

export const ticks = defineHandler({
  route: "/api/ticks",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const after = Number(getRequestHeader(event, "last-event-id") ?? 0)
    return createEventStream(event, async function* (signal) {
      for (let n = after + 1; n <= after + 5 && !signal.aborted; n++) {
        yield { data: { n }, id: String(n), retry: 5000 }
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    })
  },
})
