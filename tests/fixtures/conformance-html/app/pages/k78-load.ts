import { Link, useData, read } from "@hamur/adapter-html"
import { k78Whoami } from "#server"

export const reads = { user: read(k78Whoami) }

export default function K78Load(): string {
  return `<main><h1>K78 load page</h1><p>Data: ${JSON.stringify(useData(reads))}</p><p>${Link({ to: "/k78", children: "K78 hub" })}</p></main>`
}
