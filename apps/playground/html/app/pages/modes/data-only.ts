import { useData, read } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"

const listRows = () => [
  { id: 1, label: "Visits" },
  { id: 2, label: "Signups" },
]

export const reads = { rows: read(listRows) }

export const meta = { ssr: "data-only" } satisfies PageMeta

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function DataOnly(): string {
  const { rows } = useData(reads)
  return `<main><h1>data-only</h1><ul>${rows.map((row) => `<li>${escape(row.label)}</li>`).join("")}</ul></main>`
}
