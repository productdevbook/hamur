import { Link, read, useData } from "@hamur/adapter-preact"
import { getVisit } from "#server"

export const meta = { layout: false }

export const reads = { visit: read(getVisit) }

export default function Twin() {
  const { visit } = useData(reads)
  return (
    <main>
      <h1>Twin</h1>
      <p>{`Visit ${visit.run} of the twin`}</p>
      <Link to="/twin/b">Other twin</Link>
    </main>
  )
}
