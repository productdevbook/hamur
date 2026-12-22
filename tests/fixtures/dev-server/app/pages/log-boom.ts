import { loadLogBoom } from "#server"
import { read } from "hamur/app"

export const reads = { logBoom: read(loadLogBoom) }

export default function LogBoom(): string {
  return "<main><h1>never</h1></main>"
}
