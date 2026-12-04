import { useData } from "@hamur/adapter-html"

export default function K78ChainB(): string {
  return `<main><h1>K78 chain b</h1><p>Data: ${JSON.stringify(useData())}</p></main>`
}
