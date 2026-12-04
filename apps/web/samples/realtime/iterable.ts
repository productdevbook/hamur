import { defineHandler } from "hamur/server"

export const countdown = defineHandler({
  route: "/api/countdown",
  method: "GET",
  async *handler(_, { signal }) {
    for (let n = 5; n >= 0 && !signal.aborted; n--) {
      yield { n }
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  },
})
