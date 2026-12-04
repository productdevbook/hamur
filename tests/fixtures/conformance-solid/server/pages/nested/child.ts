import { defineHandler } from "hamur/server"

export const loadNestedChild = defineHandler({
  method: "GET",
  handler() {
    return { child: "c" }
  },
})
