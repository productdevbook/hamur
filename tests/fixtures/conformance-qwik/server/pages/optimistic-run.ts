import { defineHandler } from "hamur/server"

import { rows } from "../utils/todos.ts"

export const loadOptimisticRun = defineHandler({
  method: "GET",
  handler() {
    return { rows: [...rows] }
  },
})
