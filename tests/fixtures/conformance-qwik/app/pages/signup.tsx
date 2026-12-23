import { $, component$ } from "@qwik.dev/core"
import { Form, useForm } from "@hamur/adapter-qwik"
import { actionSignup } from "#server"

export default component$(() => {
  const form = useForm($(actionSignup))
  const { fields } = form
  return (
    <main>
      <h1>Signup</h1>
      <Form action={actionSignup}>
        <input {...fields.email.as("email")} />
        <input name="note" />
        {fields.email.issues().map((issue) => (
          <p key={issue.message}>{`Email: ${issue.message}`}</p>
        ))}
        <button>Join</button>
      </Form>
      <p>{`Pending: ${form.pending}`}</p>
      <p>{`Joined: ${form.result?.ok ? "yes" : "no"}`}</p>
    </main>
  )
})
