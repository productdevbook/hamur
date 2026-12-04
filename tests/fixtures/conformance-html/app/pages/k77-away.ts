import { useData } from "@hamur/adapter-html"

export default function K77Away(): string {
  return `<main><h1>K77 away</h1><p>Data: ${JSON.stringify(useData())}</p></main>`
}
