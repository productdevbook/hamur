import { useData } from "@hamur/adapter-solid"

export const meta = { ssr: "data-only" }

export default function DataOnly() {
  const data = useData<{ rows: Array<{ id: number; label: string }> }>()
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
