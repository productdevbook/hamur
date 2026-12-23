import { For } from "solid-js"
import { Form, useAction, useData, useForm, read } from "@hamur/adapter-solid"
import { createTodo, removeTodo, loadTodos } from "#server"

export const reads = { todos: read(loadTodos) }

export default function TodosPage() {
  const loaded = useData(reads)
  const data = () => loaded().todos
  const create = useAction(createTodo)
  const creating = useForm(createTodo)
  const remove = useAction(removeTodo)
  const error = () => (create.failure()?.data as { errors?: { title?: string } } | undefined)?.errors?.title
  return (
    <main>
      <h1>Todos</h1>
      <ul>
        <For each={data().todos}>
          {(todo) => (
            <li>
              <span>{todo}</span>
              <Form action={removeTodo}>
                <input type="hidden" name="title" value={todo} />
                <button>{`Remove ${todo}`}</button>
              </Form>
            </li>
          )}
        </For>
      </ul>
      <p>{`Todos: ${data().todos.length}`}</p>
      <Form action={createTodo}>
        <input name="title" />
        <button>Add</button>
      </Form>
      {creating.pending() ? <p>Saving…</p> : null}
      {error() ? <p>{`Error: ${error()}`}</p> : null}
      {remove.state()?.removed ? <p>{`Removed: ${remove.state()!.removed}`}</p> : null}
    </main>
  )
}
