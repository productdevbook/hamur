import { useState, type FormEvent } from "react"
import { useRoute } from "@hamur/adapter-react"
import { $fetch } from "hamur/app"

export default function ResetPassword() {
  const { token } = useRoute().query
  const [status, setStatus] = useState("")

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get("password")
    try {
      await $fetch("/auth/reset", { method: "POST", body: { token, password } })
      setStatus("Your password is changed")
    } catch {
      setStatus("This link has expired or was already used")
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <input name="password" type="password" autoComplete="new-password" minLength={12} required />
      <button>Set the new password</button>
      <p role="status">{status}</p>
    </form>
  )
}
