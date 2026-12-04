import { useData } from "@hamur/adapter-html"

export default function Post(): string {
  const { renders } = useData<{ renders: number }>()
  return `<main><p id="renders">${renders}</p></main>`
}
