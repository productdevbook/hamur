import { Island } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import Below from "../islands/Below.tsx"
import Eager from "../islands/Eager.tsx"
import Idle from "../islands/Idle.tsx"
import Narrow from "../islands/Narrow.tsx"
import Only from "../islands/Only.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Directives() {
  return (
    <article>
      <h1>Directives</h1>
      <Island component={Eager} props={{ label: "eager" }} />
      <Island component={Idle} props={{ label: "idle" }} on="idle" />
      <Island component={Narrow} props={{ label: "narrow" }} on={{ media: "(max-width: 600px)" }} />
      <Island component={Only} props={{ label: "only" }} on="only" fallback={<p id="only-fallback">only-fallback</p>} />
      <div style={{ height: "3000px" }} />
      <Island component={Below} props={{ label: "below" }} on="visible" />
    </article>
  )
}
