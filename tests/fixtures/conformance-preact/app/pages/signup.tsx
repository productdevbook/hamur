import type { JSX } from "preact"
import { Form, useForm } from "@hamur/adapter-preact"
import { actionSignup } from "#server"

export default function SignupPage() {
  const form = useForm(actionSignup)
  const { fields } = form
  return (
    <main>
      <h1>Signup</h1>
      <Form action={actionSignup}>
        <input {...(fields.email.as("email") as JSX.IntrinsicElements["input"])} />
        <input name="note" />
        {fields.email.issues().map((issue, at) => (
          <p key={at}>{`Email: ${issue.message}`}</p>
        ))}
        <button>Join</button>
      </Form>
      <p>{`Pending: ${form.pending}`}</p>
      <p>{`Joined: ${(form.result as { ok?: boolean } | undefined)?.ok ? "yes" : "no"}`}</p>
    </main>
  )
}
