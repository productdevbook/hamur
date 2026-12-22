import { read } from "hamur/app"
import { loadNestedChild } from "#server"

export const reads = { child: read(loadNestedChild) }

export default function Child() {
  return <p>Child</p>
}
