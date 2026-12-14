import { Island, ServerIsland } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <main>
      <h1>shared</h1>
      <Island component={Counter} />
      <ServerIsland name="Note" fallback={<p id="note-fallback">Loading the note</p>} />
    </main>
  )
}
