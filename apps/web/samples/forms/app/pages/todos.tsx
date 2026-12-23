import { Form, read, useAction, useData, useForm } from "@hamur/adapter-react"
import { addTodo, listTodos, removeTodo } from "#server"

export const reads = { todos: read(listTodos) }

export default function Todos() {
  const { todos } = useData(reads)
  const form = useForm(addTodo)
  const removal = useAction(removeTodo)
  return (
    <main>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>
            {todo.title}
            <Form action={removeTodo} instance={todo.id}>
              <input type="hidden" name="id" value={todo.id} />
              <button>Remove</button>
            </Form>
          </li>
        ))}
      </ul>
      <Form action={addTodo} reset>
        <input {...form.fields.title.as("text")} />
        {form.fields.title.issues().map((issue) => (
          <p role="alert" key={issue.message}>
            {issue.message}
          </p>
        ))}
        <button disabled={form.pending}>Add</button>
      </Form>
      {form.pending ? <p>Saving…</p> : null}
      {removal.failure ? <p role="alert">{removal.failure.data.message}</p> : null}
    </main>
  )
}
