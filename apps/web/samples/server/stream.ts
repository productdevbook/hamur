import { createEventStream, defineHandler } from "hamur/server"

export const count = defineHandler({
  route: "/api/count",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const stream = createEventStream(event)
    let count = 0
    const timer = setInterval(() => {
      void stream.push({ count: ++count }, { id: String(count) })
      if (count === 5) {
        clearInterval(timer)
        stream.close()
      }
    }, 1000)
    stream.onClosed(() => clearInterval(timer))
    return stream.send()
  },
})
