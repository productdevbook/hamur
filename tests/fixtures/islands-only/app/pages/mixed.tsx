import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import HtmlShown from "#app/islands/html/Shown"
import Shared from "../islands/Shared"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function MixedPage() {
  return (
    <main>
      <h1>Mixed</h1>
      <Island component={Shared} props={{ start: 5 }} />
      <Island component={HtmlShown} props={{ start: 1 }} />
    </main>
  )
}
