import { useData } from "@hamur/adapter-react"
import type { PageMeta } from "hamur/app"

export const meta = { ssr: "data-only" } satisfies PageMeta

export default function Chart() {
  const { rows } = useData<{ rows: Array<{ id: number; label: string }> }>()
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.id}>{row.label}</li>
      ))}
    </ul>
  )
}
