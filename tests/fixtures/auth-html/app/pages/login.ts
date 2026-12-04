import { guest } from "@hamur/auth/route-middleware"

export const meta = { middleware: [guest] }

export default function Login(): string {
  return `<main><h1>Login</h1><button type="button" data-login>Log in</button></main>`
}
