import { Link, useData } from "@hamur/adapter-solid"
import { reads } from "../../layouts/shelf.tsx"

export const meta = { layout: "shelf" }

export default function FirstShelf() {
  const data = useData(reads)
  return (
    <main>
      <h1>First shelf</h1>
      <p>{`Visit ${data().visit.run} of the shelf`}</p>
      <Link to="/shelf/second">Second</Link>
    </main>
  )
}
