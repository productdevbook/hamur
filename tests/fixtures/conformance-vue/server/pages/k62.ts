import { defineHandler } from "hamur/server"
import { calls } from "../utils/k.ts"

export const loadK62App = defineHandler({
  method: "GET",
  handler() {
    return { loads: ++calls.k62Loads }
  },
})
