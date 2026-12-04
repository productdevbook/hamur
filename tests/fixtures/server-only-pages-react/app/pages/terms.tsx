import { useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { HEAVY } from "../heavy.ts"

export const meta = { serverOnly: true } satisfies PageMeta

export default function Terms() {
  const data = useData<{ version: string }>()
  return (
    <article data-heavy={HEAVY.length}>
      <h1>HAMUR_PAGE_MARKER_593</h1>
      <p>{data.version}</p>
    </article>
  )
}
