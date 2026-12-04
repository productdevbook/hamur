import { createStream, defineHandler } from "hamur/server"

export const lines = defineHandler({
  route: "/api/lines",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return createStream(
      event,
      async (s) => {
        for (let i = 1; i <= 5 && !s.aborted; i++) {
          await s.write(`line ${i}\n`)
          await s.sleep(1000)
        }
      },
      { type: "text/plain; charset=utf-8" },
    )
  },
})
