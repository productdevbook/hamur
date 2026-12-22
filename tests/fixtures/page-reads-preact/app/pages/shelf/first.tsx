import { Link, useData } from "@hamur/adapter-preact"
import { reads } from "../../layouts/shelf.tsx"

export const meta = { layout: "shelf" }

export default function FirstShelf() {
  const { visit } = useData(reads)
  return (
    <main>
      <h1>First shelf</h1>
      <p>{`Visit ${visit.run} of the shelf`}</p>
      <Link to="/shelf/second">Second</Link>
    </main>
  )
}
