import { Link } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"

export const meta = { viewTransition: true } satisfies PageMeta

export default function K64Vt() {
  return (
    <main>
      <h1 id="k64-vt">K64 view transition</h1>
      <p>
        <Link to="/k64-vt?step=2">K64 step two</Link>
      </p>
    </main>
  )
}
