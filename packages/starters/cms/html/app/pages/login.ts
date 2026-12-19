import { Link, useHead, useRoute } from "@hamur/adapter-html"

export default function Login(): string {
  const { query } = useRoute()
  useHead({ title: "Log in" })
  return `<main>
  <h1>Log in</h1>
  <form method="post" data-account-form="/auth/login">
    <label>Email <input name="email" type="email" autocomplete="username" required></label>
    <label>Password <input name="password" type="password" autocomplete="current-password" required></label>
    <p role="alert" hidden></p>
    <button type="submit">Log in</button>
  </form>
  <p>${Link({ to: "/signup", query: () => query, children: "Create an account" })}</p>
</main>`
}
