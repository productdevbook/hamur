import { useData, read } from "@hamur/adapter-html"
import { loadParentChild } from "#server"

export const reads = { page: read(loadParentChild) }

export default function Child(): string {
  const { page } = useData(reads)
  return `<p>Child data: ${page.child}</p>`
}
