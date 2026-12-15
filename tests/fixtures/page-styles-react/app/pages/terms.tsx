import type { PageMeta } from "hamur/app"
import Card from "../components/Card.tsx"
import "../styles/page.css"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Terms() {
  return (
    <main>
      <h1>Terms HAMUR_SERVER_PAGE_MARKER</h1>
      <Card id="page-card" />
    </main>
  )
}
