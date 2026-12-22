import { useData, read } from "@hamur/adapter-html"
import { k78Row } from "#server"

export const reads = { k78Row: read(k78Row, { chain: "b" }) }

export default function K78ChainB(): string {
  return `<main><h1>K78 chain b</h1><p>Data: ${JSON.stringify(useData(reads).k78Row)}</p></main>`
}
