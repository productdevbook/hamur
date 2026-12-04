import { useState, type FormEvent } from "react"
import { useUserSession } from "@hamur/auth/react"
import { $fetch, navigateTo, type PageMeta } from "hamur/app"
import { guest } from "@hamur/auth/route-middleware"

export const meta = { middleware: [guest] } satisfies PageMeta

export default function Register() {
  const session = useUserSession()
  const [error, setError] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      await $fetch("/auth/register", {
        method: "POST",
        body: {
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          password: String(form.get("password") ?? ""),
        },
      })
      await session.fetch()
      await navigateTo("/account", { replace: true })
    } catch {
      setError("Could not create the account: the email or name may be taken")
    }
  }

  return (
    <main>
      <h1>Create an account</h1>
      <form onSubmit={(event) => void submit(event)}>
        <input name="name" autoComplete="nickname" maxLength={64} placeholder="Name" required />
        <input name="email" type="email" autoComplete="username" required />
        <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        {error ? <p role="alert">{error}</p> : null}
        <button>Create account</button>
      </form>
    </main>
  )
}
