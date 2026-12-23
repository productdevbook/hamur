import { read, searchParam, useData } from "@hamur/adapter-html"
import { k77Aborted } from "#server"

export const reads = { aborted: read(k77Aborted, { wait: searchParam("wait") }) }

export default function K77Signal(): string {
  return `<main><h1>K77 signal</h1><p>Data: ${JSON.stringify(useData(reads))}</p></main>`
}
