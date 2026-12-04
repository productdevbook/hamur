import { For } from "solid-js"
import { Form, useForm } from "@hamur/adapter-solid"
import { actionSignup } from "#server"

export default function SignupPage() {
  const form = useForm(actionSignup)
  const { fields } = form
  return (
    <main>
      <h1>Signup</h1>
      <Form action={actionSignup}>
        <input {...fields.email.as("email")} />
        <input name="note" />
        <For each={fields.email.issues()}>{(issue) => <p>{`Email: ${issue.message}`}</p>}</For>
        <button>Join</button>
      </Form>
      <p>{`Pending: ${form.pending()}`}</p>
      <p>{`Joined: ${(form.result() as { ok?: boolean } | undefined)?.ok ? "yes" : "no"}`}</p>
    </main>
  )
}
