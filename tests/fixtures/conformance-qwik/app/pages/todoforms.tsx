import { $, component$ } from "@qwik.dev/core"
import { Form, useForm } from "@hamur/adapter-qwik"
import { actionTodoforms } from "#server"

export default component$(() => {
  const form = useForm($(actionTodoforms))
  return (
    <main>
      <h1>Todo forms</h1>
      {[1, 2, 3].map((n) => (
        <Form key={n} action={actionTodoforms} instance={n}>
          <input type="hidden" name="title" value={`todo ${n}`} />
          <button>{`Save ${n}`}</button>
          <p>{`Row ${n} pending: ${form.for(n).pending}`}</p>
        </Form>
      ))}
    </main>
  )
})
