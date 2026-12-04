import { useHead } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import { guest } from "@hamur/auth/route-middleware"

export const meta = { middleware: [guest] } satisfies PageMeta

export default function Login(): string {
  useHead({ title: "Log in" })
  return `<main>
  <h1>Log in</h1>
  <form data-login-form>
    <input name="email" type="email" autocomplete="username" placeholder="ada@example.com" required>
    <input name="password" type="password" autocomplete="current-password" required>
    <p role="alert" data-login-error hidden>Wrong email or password</p>
    <button type="submit">Log in</button>
  </form>
</main>`
}
