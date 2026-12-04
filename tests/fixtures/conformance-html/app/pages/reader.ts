import { useFetch } from "@hamur/adapter-html"

export default function Reader(): string {
  const result = useFetch<number>("/api/n")
  return `<main><button type="button">Toggle</button><p>Reader: ${result.data ?? "none"}</p></main>`
}
