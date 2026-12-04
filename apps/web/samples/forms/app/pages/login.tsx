import { Form, useForm, useRoute, useState as useSharedState } from "@hamur/adapter-react"
import { logIn, logOut } from "#server"

export default function Login() {
  const [user] = useSharedState<string | null>("user", null)
  const { fields } = useForm(logIn)
  const next = useRoute().query.next
  if (user) {
    return (
      <Form action={logOut} reloadDocument>
        <p>Signed in as {user}.</p>
        <button>Log out</button>
      </Form>
    )
  }
  return (
    <Form action={logIn} reloadDocument>
      <input {...fields.name.as("text")} placeholder="Name" />
      {typeof next === "string" ? <input type="hidden" name="next" value={next} /> : null}
      {fields.name.issues().map((issue) => (
        <p role="alert" key={issue.message}>
          {issue.message}
        </p>
      ))}
      <button>Log in</button>
    </Form>
  )
}
