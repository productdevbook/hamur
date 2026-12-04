import { Link, useApp } from "@hamur/adapter-html"
import auth from "../middleware/auth.ts"

export const meta = { layout: "plain", middleware: [auth] }

export default function Meta(): string {
  const app = useApp()
  return `<main>
  <h1>Meta</h1>
  <p>Site: ${String(app.siteName)}</p>
  <nav>${Link({ to: "/", children: "Home" })} ${Link({ to: "/meta?guest=1", children: "Guest redirect" })}</nav>
</main>`
}
