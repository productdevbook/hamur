import { useData } from "@hamur/adapter-html"

export default function K77Missing(): string {
  return `<main><h1>K77 missing</h1><p>Data: ${JSON.stringify(useData())}</p></main>`
}
