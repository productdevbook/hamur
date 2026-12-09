import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>K68 nav</h1>
    <p>
      <Link to="/deferred">K68 go deferred</Link>
    </p>
  </main>
))
