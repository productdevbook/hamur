import { useData, read } from "@hamur/adapter-solid"
import { loadParentChild } from "#server"

export const reads = { page: read(loadParentChild) }

export default function Child() {
  const data = useData(reads)
  return <p>Child data: {data().page.child}</p>
}
