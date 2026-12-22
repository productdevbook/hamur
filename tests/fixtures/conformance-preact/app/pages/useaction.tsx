import { Form, useAction, useData, read } from "@hamur/adapter-preact"
import { addTodo, getTime, loadUseaction } from "#server"
import FnPending from "../components/FnPending"

export const reads = { useaction: read(loadUseaction) }

const stamp = (value: unknown) => (value instanceof Date ? `Date ${value.toISOString()}` : "none")

export default function UseActionPage() {
  const {
    useaction: { todos },
  } = useData(reads)
  const add = useAction(addTodo)
  const time = useAction(getTime)
  return (
    <main>
      <h1>Use action</h1>
      <ul>
        {todos.map((todo, at) => (
          <li key={at}>{todo}</li>
        ))}
      </ul>
      <p>{`Todos: ${todos.length}`}</p>
      <p>{`Pending: ${add.pending}`}</p>
      <p>{`Last: ${add.state ?? "none"}`}</p>
      <p>{`Time: ${stamp(time.state)}`}</p>
      <button type="button" onClick={() => void time.run()}>
        Get time
      </button>
      <button type="button" onClick={() => void add.run("one")}>
        Add todo
      </button>
      <button
        type="button"
        onClick={() => {
          void add.run("first")
          void add.run("second")
        }}
      >
        Add two
      </button>
      <Form action={addTodo}>
        <input name="title" defaultValue="nojs" />
        <button>Add no JS</button>
        <FnPending />
      </Form>
    </main>
  )
}
