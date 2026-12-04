import { defineHandler } from "hamur/server"

export const countdown = defineHandler({
  async *handler(from: number, { signal }) {
    for (let n = from; n >= 0 && !signal.aborted; n--) {
      yield n
      await new Promise((resolve) => setTimeout(resolve, 200))
    }
  },
})
