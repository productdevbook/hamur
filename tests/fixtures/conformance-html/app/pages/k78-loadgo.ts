import { Link, useData, read } from "@hamur/adapter-html"
import { k78Go } from "#server"

export const reads = { user: read(k78Go) }

export default function K78Loadgo(): string {
  return `<main><h1>K78 load redirect page</h1><p>Data: ${JSON.stringify(useData(reads))}</p><p>${Link({ to: "/k78", children: "K78 hub" })}</p></main>`
}
