import { useData } from "@hamur/adapter-html"

export const meta = { ssr: "data-only" }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function DataOnly(): string {
  const { rows } = useData<{ rows: Array<{ id: number; label: string }> }>()
  return `<main><h1>data-only</h1><ul>${rows.map((row) => `<li>${escape(row.label)}</li>`).join("")}</ul></main>`
}
