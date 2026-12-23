import { For } from "solid-js"
import { Form, useAction, useData, read } from "@hamur/adapter-solid"
import { addTodo, getTime, loadUseaction } from "#server"
import FnPending from "../components/FnPending"

export const reads = { useaction: read(loadUseaction) }

const stamp = (value: unknown) => (value instanceof Date ? `Date ${value.toISOString()}` : "none")

export default function UseActionPage() {
  const loaded = useData(reads)
  const data = () => loaded().useaction
  const add = useAction(addTodo)
  const time = useAction(getTime)
  return (
    <main>
      <h1>Use action</h1>
      <ul>
        <For each={data().todos}>{(todo) => <li>{todo}</li>}</For>
      </ul>
      <p>{`Todos: ${data().todos.length}`}</p>
      <p>{`Pending: ${add.pending()}`}</p>
      <p>{`Last: ${add.state() ?? "none"}`}</p>
      <p>{`Time: ${stamp(time.state())}`}</p>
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
        <input name="title" value="nojs" />
        <button>Add no JS</button>
        <FnPending />
      </Form>
    </main>
  )
}
