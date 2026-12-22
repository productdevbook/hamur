import { Link, read, useData } from "@hamur/adapter-html"
import { loadK80 } from "#server"

export const reads = { k80: read(loadK80) }

export default function K80(): string {
  const { k80: data } = useData(reads)
  return `<main><h1>K80</h1><p>K80 user: ${data.user} · ${data.greeting} · set on ${data.side}</p><p>${Link({ to: "/k80?again=1", children: "K80 again" })}</p></main>`
}
