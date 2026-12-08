import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Parts</h1>
    <Link to="/server-part">Server part page</Link>
    <Link to="/client-part">Client part page</Link>
  </main>
))
