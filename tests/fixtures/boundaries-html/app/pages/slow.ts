import { loadSlow } from "#server"
import { read } from "hamur/app"

export const reads = { slow: read(loadSlow) }

export const meta = { layout: "counter" }

export default function Slow(): string {
  return `<h1 id="slow">Slow page</h1>`
}
