import { useData, read } from "@hamur/adapter-html"
import { k77Away } from "#server"

export const reads = { value: read(k77Away) }

export default function K77Away(): string {
  return `<main><h1>K77 away</h1><p>Data: ${JSON.stringify(useData(reads))}</p></main>`
}
