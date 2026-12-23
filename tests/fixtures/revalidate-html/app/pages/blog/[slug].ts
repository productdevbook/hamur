import { useData, read } from "@hamur/adapter-html"
import { countRender } from "#server"

export const reads = { countRender: read(countRender) }

export default function Post(): string {
  const {
    countRender: { renders },
  } = useData(reads)
  return `<main><p id="renders">${renders}</p></main>`
}
