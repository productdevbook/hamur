import { useData, read } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"

const listRows = () => [
  { id: 1, label: "Visits" },
  { id: 2, label: "Signups" },
]

export const reads = { rows: read(listRows) }

export const meta = { ssr: "data-only" } satisfies PageMeta

export default function DataOnly() {
  const data = useData(reads)
  return (
    <main>
      <h1>data-only</h1>
      <ul>
        {data().rows.map((row) => (
          <li>{row.label}</li>
        ))}
      </ul>
    </main>
  )
}
