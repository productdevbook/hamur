import { Form, useAction, useData } from "@hamur/adapter-html"
import { addTodo, getTime } from "#server"

const stamp = (value: unknown) => (value instanceof Date ? `Date ${value.toISOString()}` : "none")

export default function UseActionPage(): string {
  const { todos } = useData<{ todos: string[] }>()
  const add = useAction(addTodo)
  const time = useAction(getTime)
  const items = todos.map((todo) => `<li>${todo}</li>`).join("")
  return `<main><h1>Use action</h1><ul>${items}</ul><p>Todos: ${todos.length}</p><p>Pending: ${add.pending}</p><p>Last: ${add.state ?? "none"}</p><p>Time: ${stamp(time.state)}</p><button type="button">Get time</button><button type="button">Add todo</button><button type="button">Add two</button>${Form({ action: addTodo }, '<input name="title" value="nojs"><button>Add no JS</button>')}</main>`
}
