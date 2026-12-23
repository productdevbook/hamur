import { $, component$, useComputed$ } from "@qwik.dev/core"
import { Form, useAction, useData, read } from "@hamur/adapter-qwik"
import { createTodo, removeTodo, loadTodos } from "#server"

export const reads = { todos: read(loadTodos) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.todos)
  const create = useAction($(createTodo))
  const remove = useAction($(removeTodo))
  const error = (create.failure?.data as { errors?: { title?: string } } | undefined)?.errors?.title
  return (
    <main>
      <h1>Todos</h1>
      <ul>
        {data.value.todos.map((todo) => (
          <li key={todo}>
            <span>{todo}</span>
            <Form action={removeTodo}>
              <input type="hidden" name="title" value={todo} />
              <button>{`Remove ${todo}`}</button>
            </Form>
          </li>
        ))}
      </ul>
      <p>{`Todos: ${data.value.todos.length}`}</p>
      <Form action={createTodo}>
        <input name="title" />
        <button>Add</button>
      </Form>
      {error ? <p>{`Error: ${error}`}</p> : null}
      {remove.state?.removed ? <p>{`Removed: ${remove.state.removed}`}</p> : null}
    </main>
  )
})
