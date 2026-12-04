import { Link } from "@hamur/adapter-preact"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: [k78auth] }

export default function K78Route() {
  return (
    <main>
      <h1>K78 route page</h1>
      <p>
        <Link to="/k78">K78 hub</Link>
      </p>
    </main>
  )
}
