import { createEventStream, defineHandler } from "hamur/server"
import { tick } from "../utils/schema.ts"

export const getApiTicks = defineHandler({
  route: "/api/ticks",
  method: "GET",
  events: tick,
  handler(_, { event }) {
    const stream = createEventStream(event)
    stream.push({ n: 1 })
    stream.push({ n: 2 })
    stream.close()
    return stream.send()
  },
})
