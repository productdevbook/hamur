import { Form, useAction, useData, useForm, read } from "@hamur/adapter-preact"
import { createTodo, removeTodo, loadTodos } from "#server"

export const reads = { todos: read(loadTodos) }

export default function TodosPage() {
  const {
    todos: { todos },
  } = useData(reads)
  const create = useAction(createTodo)
  const creating = useForm(createTodo)
  const remove = useAction(removeTodo)
  return (
    <main>
      <h1>Todos</h1>
      <ul>
        {todos.map((todo) => (
          <li key={todo}>
            <span>{todo}</span>
            <Form action={removeTodo}>
              <input type="hidden" name="title" value={todo} />
              <button>{`Remove ${todo}`}</button>
            </Form>
          </li>
        ))}
      </ul>
      <p>{`Todos: ${todos.length}`}</p>
      <Form action={createTodo}>
        <input name="title" />
        <button>Add</button>
      </Form>
      {creating.pending ? <p>Saving…</p> : null}
      {create.failure ? <p>{`Error: ${(create.failure.data as { errors: { title: string } }).errors.title}`}</p> : null}
      {remove.state?.removed ? <p>{`Removed: ${remove.state.removed}`}</p> : null}
    </main>
  )
}
