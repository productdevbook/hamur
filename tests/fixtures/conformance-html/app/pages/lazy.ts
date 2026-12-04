import { useFetch } from "@hamur/adapter-html"

export default function Lazy(): string {
  const result = useFetch<{ v: string }>("/api/slow", { lazy: true })
  return `<main><p>Lazy: ${result.status} ${result.data?.v ?? "none"}</p></main>`
}
