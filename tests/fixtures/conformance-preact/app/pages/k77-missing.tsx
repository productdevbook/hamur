import { useData, read } from "@hamur/adapter-preact"
import { k77Missing } from "#server"

export const reads = { value: read(k77Missing) }

export default function K77Missing() {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 missing</h1>
      <p>{`Data: ${JSON.stringify(data)}`}</p>
    </main>
  )
}
