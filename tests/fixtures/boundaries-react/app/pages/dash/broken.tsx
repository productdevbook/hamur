import { loadBroken } from "#server"
import { read } from "hamur/app"

export const reads = { broken: read(loadBroken) }

export default function Broken() {
  return <h1>Broken page ok</h1>
}
