import { Form, read, useAction, useData, useOptimistic } from "@hamur/adapter-react"
import { addTodo, listTodos } from "#server"

export const reads = { todos: read(listTodos) }

export default function Quick() {
  const { todos } = useData(reads)
  const add = useAction(addTodo)
  const shown = useOptimistic(todos, (current, pending) => [
    ...current,
    ...pending.flatMap((run) => {
      const title = run.formData?.get("title") ?? (run.input as { title?: string } | undefined)?.title
      return typeof title === "string" ? [{ id: -1, title: `${title} (saving)` }] : []
    }),
  ])
  return (
    <main>
      <ul>
        {shown.map((todo, at) => (
          <li key={at}>{todo.title}</li>
        ))}
      </ul>
      <Form action={addTodo} reset>
        <input name="title" />
        <button disabled={add.pending}>Add</button>
      </Form>
      {add.error ? <p role="alert">{add.error.message}</p> : null}
      <button type="button" onClick={() => void add.run({ title: "From code" })}>
        Add from code
      </button>
    </main>
  )
}
