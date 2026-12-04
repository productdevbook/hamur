import { useData } from "@hamur/adapter-html"

export default function BigData(): string {
  const { text } = useData<{ text: string }>()
  return `<main><h1>Big data</h1><p>Big: ${text.length} ${text.slice(-3)}</p></main>`
}
