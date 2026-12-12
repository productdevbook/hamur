import { defineHandler, std } from "hamur/server"

interface Todo {
  id: number
  title: string
}

const todos: Todo[] = [{ id: 1, title: "Read the recipe" }]

export const listTodos = defineHandler({
  method: "GET",
  handler: (): Todo[] => [...todos],
})

export const addTodo = defineHandler({
  input: std.object({ title: std.string({ min: 1 }) }),
  handler({ title }): Todo {
    const todo = { id: todos.length + 1, title }
    todos.push(todo)
    return todo
  },
})
