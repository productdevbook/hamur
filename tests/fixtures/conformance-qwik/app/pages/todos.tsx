import { component$ } from "@qwik.dev/core"
import { Form, useData } from "@hamur/adapter-qwik"
import { createTodo, removeTodo } from "#server"

export default component$(() => {
  const data = useData<{ todos: string[] }>()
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
    </main>
  )
})
