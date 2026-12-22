import { useData, read } from "@hamur/adapter-html"
import { loadNews } from "#server"

export const reads = { news: read(loadNews) }

export default function News(): string {
  const {
    news: { headline },
  } = useData(reads)
  return `<main><h1 id="headline">${headline}</h1></main>`
}
