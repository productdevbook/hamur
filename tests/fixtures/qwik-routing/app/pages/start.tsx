import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export default component$(() => (
  <main>
    <h1>Start page</h1>
    <Link to="/deep" id="deep-link">
      Deep page
    </Link>
    <Link to="/deep" id="deep-plain" prefetch={false}>
      Deep page without prefetch
    </Link>
  </main>
))
