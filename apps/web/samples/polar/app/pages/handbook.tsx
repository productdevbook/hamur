import { read, useData } from "@hamur/adapter-react"
import { readHandbook } from "#server"

export const reads = { handbook: read(readHandbook) }

export default function Handbook() {
  const { handbook } = useData(reads)
  return (
    <main>
      <h1>Handbook</h1>
      <ol>
        {handbook.chapters.map((title) => (
          <li key={title}>{title}</li>
        ))}
      </ol>
    </main>
  )
}
