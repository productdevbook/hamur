import { createEventStream, defineHandler } from "hamur/server"
import type { EventStream } from "hamur/server"

export const events = defineHandler({
  route: "/api/events",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const stream: EventStream = createEventStream(event)
    void stream.push("ready", { retry: 3000 })
    void stream.push({ done: true })
    stream.close()
    return stream.send()
  },
})
