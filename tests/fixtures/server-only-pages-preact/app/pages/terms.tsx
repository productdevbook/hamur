import { read, useData } from "@hamur/adapter-preact"
import { HEAVY } from "../heavy.ts"
import { getTerms } from "../terms.ts"

export const meta = { serverOnly: true }

export const reads = { terms: read(getTerms) }

export default function Terms() {
  const { terms } = useData(reads)
  return (
    <article data-heavy={HEAVY.length}>
      <h1>HAMUR_PAGE_MARKER_595</h1>
      <p>{terms.version}</p>
    </article>
  )
}
