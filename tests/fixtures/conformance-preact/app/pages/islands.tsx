import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"
import Only from "../islands/Only.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function K70Islands() {
  return (
    <article>
      <h1>K70 islands</h1>
      <Island component={Only} on="only" fallback={<p id="k70-only-fallback">K70 only fallback</p>} />
      <div style={{ height: "3000px" }} />
      <Island component={Counter} props={{ start: 0 }} on="visible" />
    </article>
  )
}
