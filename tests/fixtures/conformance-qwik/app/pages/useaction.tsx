import { component$, useSignal, useComputed$ } from "@qwik.dev/core"
import { Form, useData, read } from "@hamur/adapter-qwik"
import { addTodo, getTime, loadUseaction } from "#server"

export const reads = { useaction: read(loadUseaction) }

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.useaction)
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
