import { useState, type FormEvent } from "react"
import { useUserSession } from "@hamur/auth/react"
import { $fetch, navigateTo, type PageMeta } from "hamur/app"
import { guest } from "@hamur/auth/route-middleware"

export const meta = { middleware: [guest] } satisfies PageMeta

export default function Login() {
  const session = useUserSession()
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      await $fetch("/auth/login", {
        method: "POST",
        body: { email: form.get("email"), password: form.get("password") },
      })
      await session.fetch()
      await navigateTo(location.pathname + location.search, { replace: true })
    } catch {
      setError("Wrong email or password")
    }
  }

  return (
    <main>
      <h1>Log in</h1>
      <form onSubmit={(event) => void submit(event)}>
        <input name="email" type="email" autoComplete="username" required />
        <input name="password" type="password" autoComplete="current-password" required />
        {error ? <p role="alert">{error}</p> : null}
        <button>Log in</button>
      </form>
      <a href="/auth/github?redirect=%2Faccount">Sign in with GitHub</a>
    </main>
  )
}
