import { $, component$, useComputed$ } from "@qwik.dev/core"
import { Form, useAction, useData, read } from "@hamur/adapter-qwik"
import { addTodo, getTime, loadUseaction } from "#server"

export const reads = { useaction: read(loadUseaction) }

const stamp = (value: unknown) => (value instanceof Date ? `Date ${value.toISOString()}` : "none")

export default component$(() => {
  const loaded = useData(reads)
  const data = useComputed$(() => loaded.value.useaction)
  const add = useAction($(addTodo))
  const time = useAction($(getTime))
  return (
    <main>
      <h1>Use action</h1>
      <ul>
        {data.value.todos.map((todo, index) => (
          <li key={index}>{todo}</li>
        ))}
      </ul>
      <p>{`Todos: ${data.value.todos.length}`}</p>
      <p>{`Pending: ${add.pending}`}</p>
      <p>{`Last: ${add.state ?? "none"}`}</p>
      <p>{`Time: ${stamp(time.state)}`}</p>
      <button type="button" onClick$={() => time.run()}>
        Get time
      </button>
      <button type="button" onClick$={() => add.run("one")}>
        Add todo
      </button>
      <button type="button" onClick$={() => Promise.all([add.run("first"), add.run("second")])}>
        Add two
      </button>
      <Form action={addTodo}>
        <input name="title" value="nojs" />
        <button>Add no JS</button>
      </Form>
    </main>
  )
})
