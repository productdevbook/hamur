import { useData, read } from "@hamur/adapter-html"
import { k77Missing } from "#server"

export const reads = { value: read(k77Missing) }

export default function K77Missing(): string {
  return `<main><h1>K77 missing</h1><p>Data: ${JSON.stringify(useData(reads))}</p></main>`
}
