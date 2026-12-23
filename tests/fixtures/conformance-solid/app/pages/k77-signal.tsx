import { read, searchParam, useData } from "@hamur/adapter-solid"
import { k77Aborted } from "#server"

export const reads = { aborted: read(k77Aborted, { wait: searchParam("wait") }) }

export default function K77Signal() {
  const data = useData(reads)
  return (
    <main>
      <h1>K77 signal</h1>
      <p>{`Data: ${JSON.stringify(data())}`}</p>
    </main>
  )
}
