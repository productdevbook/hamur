import { useData } from "@hamur/adapter-html"

export default function Home(): string {
  const { line } = useData<{ line: string }>()
  return `<main><p id="line">${line}</p></main>`
}
