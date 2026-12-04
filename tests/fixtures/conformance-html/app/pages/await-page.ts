import { useFetch } from "@hamur/adapter-html"

export default function AwaitPage(): string {
  const result = useFetch<{ text: string }>("/api/await")
  return `<main><h1>${result.data?.text ?? "Waiting"}</h1></main>`
}
