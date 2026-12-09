import { defineHandler } from "hamur/server"

export const loadBigData = defineHandler({
  method: "GET",
  handler() {
    return { text: `${"a".repeat(100 * 1024)}end` }
  },
})
