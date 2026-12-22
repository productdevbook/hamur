import { read, useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"
import { listTotals } from "#server"

export const meta = { ssr: "data-only" } satisfies PageMeta
export const reads = { rows: read(listTotals) }

export default function Chart() {
  const { rows } = useData(reads)
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.id}>{row.label}</li>
      ))}
    </ul>
  )
}
