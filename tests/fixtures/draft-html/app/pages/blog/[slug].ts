import { read, useData } from "@hamur/adapter-html"
import { countRender } from "#server"

export const reads = { render: read(countRender) }

export default function Post(): string {
  const { render } = useData(reads)
  return `<main><p id="renders">${render.renders}</p><p id="draft">${render.draft}</p></main>`
}
