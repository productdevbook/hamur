import { defineHandler, withSpan } from "hamur/server"

export const loadK52 = defineHandler({
  method: "GET",
  handler: (_input: void, { event }) =>
    withSpan(
      "read k52",
      () => {
        event.log.info("k52 read")
        return { k52: true }
      },
      { event },
    ),
})
