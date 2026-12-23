import { $, component$ } from "@qwik.dev/core"
import { Form, useAction, useForm } from "@hamur/adapter-qwik"
import { signUp } from "#server"

export default component$(() => {
  const { fields } = useForm($(signUp))
  const signup = useAction($(signUp), {
    onSuccess: $((value) => console.info("Welcome", value.email)),
  })
  return (
    <main>
      <Form action={signUp}>
        <input {...fields.email.as("email")} />
        {fields.email.issues().map((issue) => (
          <p key={issue.message}>{issue.message}</p>
        ))}
        <button>Sign up</button>
      </Form>
      {signup.state && <p>Welcome, {signup.state.email}</p>}
      <button disabled={signup.pending} onClick$={() => signup.run({ email: "guest@example.com" }).catch(() => {})}>
        Continue as a guest
      </button>
    </main>
  )
})
