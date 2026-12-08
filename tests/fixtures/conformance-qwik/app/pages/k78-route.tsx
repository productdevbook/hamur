import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import k78auth from "../middleware/k78auth.ts"

export const meta = { middleware: [k78auth] }

export default component$(() => (
  <main>
    <h1>K78 route page</h1>
    <p>
      <Link to="/k78">K78 hub</Link>
    </p>
  </main>
))
