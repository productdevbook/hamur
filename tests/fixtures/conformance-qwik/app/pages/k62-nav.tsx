import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>K62 nav</h1>
    <p>
      <Link to="/settings">K62 settings</Link>
    </p>
    <p>
      <Link to="/profile">K62 profile</Link>
    </p>
    <p>
      <Link to="/k62-report">K62 report</Link>
    </p>
    <p>
      <Link to="/k62-plain">K62 plain</Link>
    </p>
    <p>
      <Link to="/settings/print">K62 print</Link>
    </p>
  </main>
))
