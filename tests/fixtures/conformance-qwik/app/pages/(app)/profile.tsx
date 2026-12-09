import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>K62 Profile</h1>
    <p>
      <Link to="/settings">K62 settings</Link>
    </p>
  </main>
))
