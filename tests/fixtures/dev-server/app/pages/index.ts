import { useData, read } from "@hamur/adapter-html"
import { loadIndex } from "#server"

export const reads = { index: read(loadIndex) }

export default function Home(): string {
  const { index: data } = useData(reads)
  return `<main><h1>Loader: ${data.version}</h1></main>`
}
