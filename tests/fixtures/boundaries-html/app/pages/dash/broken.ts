import { loadBroken } from "#server"
import { read } from "hamur/app"

export const reads = { broken: read(loadBroken) }

export default function Broken(): string {
  return `<h1>Broken page ok</h1>`
}
