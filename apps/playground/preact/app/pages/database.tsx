import { Form, useAction, useData, read } from "@hamur/adapter-preact"
import { addTodo, clearTodos, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

export default function Database() {
  const { todos } = useData(reads)
  const add = useAction(addTodo)
  const { failure } = add
  return (
    <main>
      <h1>Database</h1>
      <ul>
        {todos.map((todo) => (
          <li key={todo.id}>{todo.title}</li>
        ))}
      </ul>
      <Form action={addTodo}>
        <input name="title" />
        <button>Add todo</button>
      </Form>
      <Form action={clearTodos}>
        <button>Clear todos</button>
      </Form>
      {failure ? <p>{failure.data.title}</p> : null}
    </main>
  )
}
