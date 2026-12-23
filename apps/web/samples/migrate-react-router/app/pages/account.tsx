import { read, useData } from "@hamur/adapter-react"
import { getViewer } from "#server"

export const reads = { viewer: read(getViewer) }

export default function Account() {
  const { viewer } = useData(reads)
  return <h1>{viewer.user}</h1>
}
