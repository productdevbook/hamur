import { Form, useAction } from "@hamur/adapter-react"
import { logIn } from "#server"

export default function Login() {
  const { error, pending } = useAction(logIn)
  return (
    <main>
      <h1>Log in</h1>
      <p>The demo account is ada@buyer.test with the password analytical-engine.</p>
      <Form action={logIn} reloadDocument>
        <input name="email" type="email" autoComplete="username" required />
        <input name="password" type="password" autoComplete="current-password" required />
        <button disabled={pending}>Log in</button>
      </Form>
      {error ? <p role="alert">{error.message}</p> : null}
    </main>
  )
}
