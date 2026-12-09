import { defineHandler } from "hamur/server"

export const loadK52 = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    event.log.info("k52 loader")
    return { k52: true }
  },
})
