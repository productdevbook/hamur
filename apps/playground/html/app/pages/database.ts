import { Form, useAction, useData, read } from "@hamur/adapter-html"
import { addTodo, clearTodos, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Database(): string {
  const { todos } = useData(reads)
  const add = useAction(addTodo)
  const failure = add.failure?.data.title
  return `<main>
  <h1>Database</h1>
  <ul>${todos.map((todo) => `<li>${escape(todo.title)}</li>`).join("")}</ul>
  ${Form({ action: addTodo }, '<input name="title"><button>Add todo</button>')}
  ${Form({ action: clearTodos }, "<button>Clear todos</button>")}
  ${failure ? `<p>${escape(failure)}</p>` : ""}
</main>`
}
