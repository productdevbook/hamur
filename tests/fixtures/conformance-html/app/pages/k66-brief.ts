import { loadK66Brief } from "#server"
import { read } from "@hamur/adapter-html"

export const reads = { k66Brief: read(loadK66Brief) }

export default function K66Brief(): string {
  return `<main><h1 id="k66-brief">K66 brief</h1></main>`
}
