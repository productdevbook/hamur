import { useData } from "@hamur/adapter-html"

export default function News(): string {
  const { headline } = useData<{ headline: string }>()
  return `<main><h1 id="headline">${headline}</h1></main>`
}
