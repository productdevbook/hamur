import { Form } from "@hamur/adapter-react"
import { signIn } from "#server"

export default function Login() {
  return (
    <main>
      <h1>Login</h1>
      <Form action={signIn}>
        <button>Sign in</button>
      </Form>
    </main>
  )
}
