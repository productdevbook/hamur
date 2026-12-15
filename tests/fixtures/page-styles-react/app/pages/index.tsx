import { Island } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import Card from "../components/Card.tsx"
import Counter from "../islands/Counter.tsx"
import "../styles/page.css"

export const meta = { hydrate: "islands" } satisfies PageMeta

export default function Home() {
  return (
    <main>
      <h1>Home HAMUR_ISLAND_PAGE_MARKER</h1>
      <Card id="page-card" />
      <Island component={Counter} props={{}} />
    </main>
  )
}
