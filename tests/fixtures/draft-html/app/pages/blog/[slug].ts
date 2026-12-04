import { useData } from "@hamur/adapter-html"

export default function Post(): string {
  const { renders, draft } = useData<{ renders: number; draft: boolean }>()
  return `<main><p id="renders">${renders}</p><p id="draft">${draft}</p></main>`
}
