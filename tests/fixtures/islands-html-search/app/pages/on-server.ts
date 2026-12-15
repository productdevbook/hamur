import { useData } from "@hamur/adapter-html"

export default function Page(): string {
  const { code } = useData<{ code: string }>()
  return `<main><h1>On the server</h1><p id="code">${code}</p></main>`
}
