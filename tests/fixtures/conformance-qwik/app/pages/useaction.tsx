import { component$, useSignal } from "@qwik.dev/core"
import { Form, useData } from "@hamur/adapter-qwik"
import { addTodo, getTime } from "#server"

export default component$(() => {
  const data = useData<{ todos: string[] }>()
  const time = useSignal<string>()
  return (
    <main>
      <h1>Use action</h1>
      <ul>
        {data.value.todos.map((todo, index) => (
          <li key={index}>{todo}</li>
        ))}
      </ul>
      <p>{`Todos: ${data.value.todos.length}`}</p>
      <p>{`Time: ${time.value ?? "none"}`}</p>
      <button type="button" onClick$={async () => (time.value = `Date ${(await getTime()).toISOString()}`)}>
        Get time
      </button>
      <Form action={addTodo}>
        <input name="title" value="nojs" />
        <button>Add no JS</button>
      </Form>
    </main>
  )
})
