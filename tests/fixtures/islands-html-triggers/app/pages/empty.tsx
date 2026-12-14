import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Attach from "#app/islands/html/Attach"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Empty() {
  return (
    <main>
      <section>
        <p id="near">waiting</p>
        <Island component={Attach} props={{ target: "near" }} on="visible" />
      </section>
      <div style={{ height: "3000px" }} />
      <section>
        <p id="far">waiting</p>
        <Island component={Attach} props={{ target: "far" }} on="visible" />
      </section>
    </main>
  )
}
