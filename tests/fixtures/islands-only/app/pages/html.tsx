import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import HtmlShown from "#app/islands/html/Shown"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function HtmlPage() {
  return (
    <main>
      <h1>Html</h1>
      <Island component={HtmlShown} props={{ start: 1 }} />
    </main>
  )
}
