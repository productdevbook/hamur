import { defineHandler } from "hamur/server"

export const loadParentChild = defineHandler({
  method: "GET",
  handler() {
    return { child: "loaded" }
  },
})
