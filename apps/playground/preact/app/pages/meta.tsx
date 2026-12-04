import { Link, useApp } from "@hamur/adapter-preact"
import auth from "../middleware/auth.ts"

export const meta = { layout: "plain", middleware: [auth] }

export default function Meta() {
  const app = useApp()
  return (
    <main>
      <h1>Meta</h1>
      <p>Site: {String(app.siteName)}</p>
      <nav>
        <Link to="/">Home</Link> <Link to="/meta?guest=1">Guest redirect</Link>
      </nav>
    </main>
  )
}
