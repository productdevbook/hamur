import { useData } from "@hamur/adapter-html"

export default function Home(): string {
  const data = useData<{ version: string }>()
  return `<main><h1>Loader: ${data.version}</h1></main>`
}
