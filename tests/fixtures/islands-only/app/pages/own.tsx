import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Own from "../islands/Own"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function OwnPage() {
  return (
    <main>
      <h1>Mine</h1>
      <Island component={Own} props={{ start: 1 }} on="only" fallback={<p id="own-fallback">Loading own</p>} />
    </main>
  )
}
