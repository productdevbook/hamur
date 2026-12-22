import { For } from "solid-js"
import { Form, useAction, useData, read } from "@hamur/adapter-solid"
import { addTodo, clearTodos, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

export default function Database() {
  const data = useData(reads)
  const add = useAction(addTodo)
  const failure = add.failure
  return (
    <main>
      <h1>Database</h1>
      <ul>
        <For each={data().todos}>{(todo) => <li>{todo.title}</li>}</For>
      </ul>
      <Form action={addTodo}>
        <input name="title" />
        <button>Add todo</button>
      </Form>
      <Form action={clearTodos}>
        <button>Clear todos</button>
      </Form>
      {failure() ? <p>{failure()!.data.title}</p> : null}
    </main>
  )
}
