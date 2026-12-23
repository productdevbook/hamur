import { useData, read } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"

const listRows = () => [
  { id: 1, label: "Visits" },
  { id: 2, label: "Signups" },
]

export const reads = { rows: read(listRows) }

export const meta = { ssr: "data-only" } satisfies PageMeta

export default function DataOnly() {
  const { rows } = useData(reads)
  return (
    <main>
      <h1>data-only</h1>
      <ul>
        {rows.map((row) => (
          <li key={row.id}>{row.label}</li>
        ))}
      </ul>
    </main>
  )
}
