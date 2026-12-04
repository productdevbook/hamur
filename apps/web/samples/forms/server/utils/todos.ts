export interface Todo {
  id: number
  title: string
}

const todos: Todo[] = []
let last = 0

export const db = {
  all: (): Todo[] => [...todos],
  add(title: string): Todo {
    const todo = { id: ++last, title }
    todos.push(todo)
    return todo
  },
  remove(id: number): boolean {
    const at = todos.findIndex((todo) => todo.id === id)
    if (at >= 0) todos.splice(at, 1)
    return at >= 0
  },
}
