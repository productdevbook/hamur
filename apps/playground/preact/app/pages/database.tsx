import { Form, useAction, useData } from "@hamur/adapter-preact"
import { addTodo, clearTodos } from "#server"

export default function Database() {
  const { todos } = useData<{ todos: Array<{ id: number; title: string }> }>()
  const add = useAction(addTodo)
  const failure = add.failure as { data: { title: string } } | undefined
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
