import { useUserSession } from "@hamur/auth/preact"
import { $fetch, navigateTo } from "hamur/app"
import { guest } from "@hamur/auth/route-middleware"

export const meta = { middleware: [guest] }

export default function Login() {
  const session = useUserSession()
  const login = async () => {
    await $fetch("/login", { method: "POST" })
    await session.fetch()
    await navigateTo(location.pathname + location.search, { replace: true })
  }
  return (
    <main>
      <h1>Login</h1>
      <button type="button" onClick={() => void login()}>
        Log in
      </button>
    </main>
  )
}
