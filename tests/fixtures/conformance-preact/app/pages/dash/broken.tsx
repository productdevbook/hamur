import { loadK61Broken } from "#server"
import { read } from "@hamur/adapter-preact"

export const reads = { k61Broken: read(loadK61Broken) }

export default function K61Broken() {
  return <h1>K61 broken ok</h1>
}
