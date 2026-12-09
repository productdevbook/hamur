import { defineHandler } from "hamur/server"

import { todos } from "../utils/todos.ts"

export const loadUseaction = defineHandler({
  method: "GET",
  handler() {
    return { todos: [...todos] }
  },
})
