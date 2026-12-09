import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>K64 nav</h1>
    <p>
      <Link to="/k64-fade">K64 go fade</Link>
    </p>
    <p>
      <Link to="/k64-vt">K64 go view transition</Link>
    </p>
    <p>
      <Link to="/about">K64 go about</Link>
    </p>
  </main>
))
