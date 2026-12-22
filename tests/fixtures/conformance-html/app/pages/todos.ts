import { Form, useAction, useData, useForm, read } from "@hamur/adapter-html"
import { createTodo, removeTodo, loadTodos } from "#server"

export const reads = { todos: read(loadTodos) }

export default function TodosPage(): string {
  const {
    todos: { todos },
  } = useData(reads)
  const create = useAction(createTodo)
  const creating = useForm(createTodo)
  const remove = useAction(removeTodo)
  const items = todos
    .map(
      (todo) =>
        `<li><span>${todo}</span>${Form({ action: removeTodo }, `<input type="hidden" name="title" value="${todo}"><button>Remove ${todo}</button>`)}</li>`,
    )
    .join("")
  const saving = creating.pending ? "<p>Saving…</p>" : ""
  const failed = (create.failure?.data as { errors?: { title?: string } } | undefined)?.errors?.title
  const error = failed ? `<p>Error: ${failed}</p>` : ""
  const removed = remove.state?.removed ? `<p>Removed: ${remove.state.removed}</p>` : ""
  return `<main><h1>Todos</h1><ul>${items}</ul><p>Todos: ${todos.length}</p>${Form({ action: createTodo }, '<input name="title"><button>Add</button>')}${saving}${error}${removed}</main>`
}
