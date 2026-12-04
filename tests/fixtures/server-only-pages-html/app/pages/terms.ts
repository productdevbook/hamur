import { useData } from "@hamur/adapter-html"
import { HEAVY } from "../heavy.ts"

export const meta = { serverOnly: true }

export default function Terms(): string {
  const data = useData<{ version: string }>()
  return `<article data-heavy="${HEAVY.length}"><h1>HAMUR_PAGE_MARKER_595</h1><p>${data.version}</p></article>`
}
