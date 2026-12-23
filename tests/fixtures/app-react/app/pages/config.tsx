import { loadConfig } from "#server"
import { read } from "hamur/app"

export const reads = { config: read(loadConfig) }

export default function Config() {
  return <h1>Config</h1>
}
