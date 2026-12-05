import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Counter from "../../islands/Counter.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <article>
      <h1>Island page</h1>
      <Island component={Counter} props={{ start: 2 }} on="visible" />
    </article>
  )
}
