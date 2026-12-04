import { defineHandler } from "hamur/server"
import type { StandardSchemaV1 } from "hamur/server"

interface Todo {
  id: number
  title: string
}

const todos: Todo[] = [{ id: 1, title: "Read the recipe" }]

const titleInput: StandardSchemaV1<unknown, { title: string }> = {
  "~standard": {
    version: 1,
    vendor: "recipe",
    validate: (value) => {
      const title = (value as { title?: unknown } | undefined)?.title
      return typeof title === "string" && title
        ? { value: { title } }
        : { issues: [{ message: "A title is required", path: ["title"] }] }
    },
  },
}

export const listTodos = defineHandler({
  method: "GET",
  handler: (): Todo[] => [...todos],
})

export const addTodo = defineHandler({
  input: titleInput,
  handler({ title }): Todo {
    const todo = { id: todos.length + 1, title }
    todos.push(todo)
    return todo
  },
})
