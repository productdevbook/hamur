import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Linked from "../islands/Linked.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <main>
      <h1>linked</h1>
      <Island component={Linked} />
    </main>
  )
}
