import { loadK61Slow } from "#server"
import { read } from "@hamur/adapter-html"

export const reads = { k61Slow: read(loadK61Slow) }

export default function K61Slow(): string {
  return `<h1 id="slow">K61 slow</h1>`
}
