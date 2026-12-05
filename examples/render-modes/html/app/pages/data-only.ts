import { useData } from "@hamur/adapter-html"
import type { PageMeta } from "hamur/app"
import type { Route } from "./+types/data-only"

export const meta = { ssr: "data-only" } satisfies PageMeta

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function DataOnly(): string {
  const { rows } = useData<Route.Name>()
  return `<main><h1>data-only</h1><ul>${rows.map((row) => `<li>${escape(row.label)}</li>`).join("")}</ul></main>`
}
