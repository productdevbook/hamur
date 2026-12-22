import { read, useData } from "@hamur/adapter-solid"
import { k77Chained } from "#server"

export const reads = { chained: read(k77Chained) }

export default function K77Child() {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 child</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}
