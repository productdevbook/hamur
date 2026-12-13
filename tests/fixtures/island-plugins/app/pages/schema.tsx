import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Schema from "../islands/Schema.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <main>
      <h1>schema</h1>
      <Island component={Schema} />
    </main>
  )
}
