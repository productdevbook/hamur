import { useData } from "@hamur/adapter-preact"
import type { PageMeta } from "hamur/app"
import type { Route } from "./+types/data-only"

export const meta = { ssr: "data-only" } satisfies PageMeta

export default function DataOnly() {
  const { rows } = useData<Route.Name>()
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
