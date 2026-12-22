import { read, useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { HEAVY } from "../heavy.ts"
import { getTerms } from "../terms.ts"

export const meta = { serverOnly: true } satisfies PageMeta

export const reads = { terms: read(getTerms) }

export default function Terms() {
  const { terms } = useData(reads)
  return (
    <article data-heavy={HEAVY.length}>
      <h1>HAMUR_PAGE_MARKER_593</h1>
      <p>{terms.version}</p>
    </article>
  )
}
