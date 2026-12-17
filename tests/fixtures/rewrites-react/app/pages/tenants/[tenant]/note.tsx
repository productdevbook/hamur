import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Note from "../../../islands/Note.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function NotePage() {
  return (
    <main>
      <h1>Note</h1>
      <Island component={Note} />
    </main>
  )
}
