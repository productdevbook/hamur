import { useData } from "@hamur/adapter-solid"
import { HEAVY } from "../heavy.ts"

export const meta = { serverOnly: true }

export default function Terms() {
  const data = useData<{ version: string }>()
  const version = data().version
  return (
    <article data-heavy={HEAVY.length}>
      <h1>HAMUR_PAGE_MARKER_595</h1>
      <p>{version}</p>
    </article>
  )
}
