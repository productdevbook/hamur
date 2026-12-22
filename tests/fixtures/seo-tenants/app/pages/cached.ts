import { read, useData, useSiteConfig } from "@hamur/adapter-html"

let renders = 0

function countRender() {
  return { render: ++renders }
}

export const reads = { count: read(countRender) }

export default function Cached(): string {
  const { count } = useData(reads)
  return `<main><p>tenant ${useSiteConfig().tenant} render ${count.render}</p></main>`
}
