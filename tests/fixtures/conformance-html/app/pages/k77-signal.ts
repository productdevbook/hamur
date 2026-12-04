import { useData } from "@hamur/adapter-html"

export default function K77Signal(): string {
  return `<main><h1>K77 signal</h1><p>Data: ${JSON.stringify(useData())}</p></main>`
}
