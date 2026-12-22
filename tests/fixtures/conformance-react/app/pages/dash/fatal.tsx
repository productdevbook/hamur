import { loadDashFatal } from "#server"
import { read } from "@hamur/adapter-react"

export const reads = { dashFatal: read(loadDashFatal) }

export default function K61Fatal() {
  return <h1>K61 fatal</h1>
}
