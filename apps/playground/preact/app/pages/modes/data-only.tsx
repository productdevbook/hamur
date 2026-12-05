import { useData } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"

export const meta = { ssr: "data-only" } satisfies PageMeta

export default function DataOnly() {
  const { rows } = useData<{ rows: Array<{ id: number; label: string }> }>()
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
