import { loadBoom } from "#server"
import { read } from "@hamur/adapter-html"

export const reads = { boom: read(loadBoom) }

export default function Boom(): string {
  return `<main><h1>Never</h1></main>`
}
