import { useData, read } from "@hamur/adapter-preact"
import { loadParentChild } from "#server"

export const reads = { page: read(loadParentChild) }

export default function Child() {
  const { page } = useData(reads)
  return <p>Child data: {page.child}</p>
}
