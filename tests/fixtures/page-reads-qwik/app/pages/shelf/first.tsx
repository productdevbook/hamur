import { component$ } from "@qwik.dev/core"
import { Link, useData } from "@hamur/adapter-qwik"
import { reads } from "../../layouts/shelf.tsx"

export const meta = { layout: "shelf" }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>First shelf</h1>
      <p>{`Visit ${data.value.visit.run} of the shelf`}</p>
      <Link to="/shelf/second">Second</Link>
    </main>
  )
})
