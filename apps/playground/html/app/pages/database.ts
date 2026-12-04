import { Form, useAction, useData } from "@hamur/adapter-html"
import { addTodo, clearTodos } from "#server"

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Database(): string {
  const { todos } = useData<{ todos: Array<{ id: number; title: string }> }>()
  const add = useAction(addTodo)
  const failure = (add.failure as { data: { title: string } } | undefined)?.data.title
  return `<main>
  <h1>Database</h1>
  <ul>${todos.map((todo) => `<li>${escape(todo.title)}</li>`).join("")}</ul>
  ${Form({ action: addTodo }, '<input name="title"><button>Add todo</button>')}
  ${Form({ action: clearTodos }, "<button>Clear todos</button>")}
  ${failure ? `<p>${escape(failure)}</p>` : ""}
</main>`
}
