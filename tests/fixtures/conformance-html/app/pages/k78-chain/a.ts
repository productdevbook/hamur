import { useData } from "@hamur/adapter-html"

export default function K78ChainA(): string {
  return `<main><h1>K78 chain a</h1><p>Data: ${JSON.stringify(useData())}</p></main>`
}
