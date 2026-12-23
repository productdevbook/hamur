import { loadK61Broken } from "#server"
import { read } from "@hamur/adapter-html"

export const reads = { k61Broken: read(loadK61Broken) }

export default function K61Broken(): string {
  return `<h1>K61 broken ok</h1>`
}
