import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>K78 list redirect page</h1>
    <p>
      <Link to="/k78">K78 hub</Link>
    </p>
  </main>
))
