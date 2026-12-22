import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"

export const meta = { layout: false }

export default component$(() => (
  <main>
    <h1>Links</h1>
    <Link to="/posts/late">Post</Link>
  </main>
))
