import { defineHandler } from "hamur/server"
import { k78Whoami } from "../data/gate.ts"

let runs = 0

export const loadK78Chain = defineHandler({
  method: "GET",
  handler: async () => ({ user: await k78Whoami(), runs: ++runs }),
})
