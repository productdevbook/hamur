import { read, useData } from "@hamur/adapter-html"
import { k77Chained } from "#server"

export const reads = { chained: read(k77Chained) }

export default function K77Child(): string {
  return `<main><h1>K77 child</h1><p>Data: ${JSON.stringify(useData(reads))}</p></main>`
}
