import { loadDashFatal } from "#server"
import { read } from "@hamur/adapter-html"

export const reads = { dashFatal: read(loadDashFatal) }

export default function K61Fatal(): string {
  return `<h1>K61 fatal</h1>`
}
