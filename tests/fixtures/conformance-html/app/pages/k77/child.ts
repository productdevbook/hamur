import { useData } from "@hamur/adapter-html"

export default function K77Child(): string {
  return `<main><h1>K77 child</h1><p>Data: ${JSON.stringify(useData())}</p></main>`
}
