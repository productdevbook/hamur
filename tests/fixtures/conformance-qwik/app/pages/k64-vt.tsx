import { component$ } from "@qwik.dev/core"
import { Link } from "@hamur/adapter-qwik"
import type { PageMeta } from "hamur/app"

export const meta = { viewTransition: true } satisfies PageMeta

export default component$(() => (
  <main>
    <h1 id="k64-vt">K64 view transition</h1>
    <p>
      <Link to="/k64-vt?step=2">K64 step two</Link>
    </p>
  </main>
))
