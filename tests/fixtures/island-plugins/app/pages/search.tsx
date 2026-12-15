import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Search from "../islands/Search.tsx"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Page() {
  return (
    <main>
      <h1>search</h1>
      <Island component={Search} />
    </main>
  )
}
