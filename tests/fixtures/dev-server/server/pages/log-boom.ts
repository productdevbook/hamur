import { defineHandler } from "hamur/server"

export const loadLogBoom = defineHandler({
  method: "GET",
  handler(_input: void, { event }) {
    event.log.info("before <b>")
    throw new Error("loader boom")
  },
})
