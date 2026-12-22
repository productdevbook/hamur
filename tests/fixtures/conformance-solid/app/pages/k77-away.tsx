import { useData, read } from "@hamur/adapter-solid"
import { k77Away } from "#server"

export const reads = { value: read(k77Away) }

export default function K77Away() {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 away</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}
