import { For } from "solid-js"
import { Form, useForm } from "@hamur/adapter-solid"
import { actionTodoforms } from "#server"

export default function TodoFormsPage() {
  const form = useForm(actionTodoforms)
  return (
    <main>
      <h1>Todo forms</h1>
      <For each={[1, 2, 3]}>
        {(n) => {
          const row = form.for(n)
          return (
            <Form action={actionTodoforms} instance={n}>
              <input type="hidden" name="title" value={`todo ${n}`} />
              <button>{`Save ${n}`}</button>
              <p>{`Row ${n} pending: ${row.pending()}`}</p>
            </Form>
          )
        }}
      </For>
    </main>
  )
}
