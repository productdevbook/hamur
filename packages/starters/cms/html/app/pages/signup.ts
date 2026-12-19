import { Link, useHead, useRoute } from "@hamur/adapter-html"

export default function Signup(): string {
  const { query } = useRoute()
  useHead({ title: "Create an account" })
  return `<main>
  <h1>Create an account</h1>
  <form method="post" data-account-form="/auth/signup">
    <label>Name <input name="name" autocomplete="name" maxlength="64" required></label>
    <label>Email <input name="email" type="email" autocomplete="username" required></label>
    <label>Password <input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
    <p role="alert" hidden></p>
    <button type="submit">Create the account</button>
  </form>
  <p>${Link({ to: "/login", query: () => query, children: "Log in" })}</p>
</main>`
}
