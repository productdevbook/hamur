import { loadBrisk } from "#server"
import { read } from "hamur/app"

export const reads = { brisk: read(loadBrisk) }

export const meta = { layout: "counter" }

export default function Brisk(): string {
  return `<h1 id="brisk">Brisk page</h1>`
}
