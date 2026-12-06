import { defineHandler } from "hamur/server"
import * as v from "valibot"

export const addTodo = defineHandler({
  input: v.object({ title: v.pipe(v.string("Write a title"), v.minLength(1, "Write a title")) }),
  handler: ({ title }) => ({ id: crypto.randomUUID(), title }),
})
