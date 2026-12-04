import { useData } from "@hamur/adapter-solid"
import type { PageMeta } from "hamur/app"
import type { Route } from "./+types/data-only"

export const meta = { ssr: "data-only" } satisfies PageMeta

export default function DataOnly() {
  const data = useData<Route.Name>()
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
