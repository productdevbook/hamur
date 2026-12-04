import { useFetch } from "@hamur/adapter-html"

export default function ClientOnlyPage(): string {
  const result = useFetch<number>("/api/n", { server: false })
  return `<main><p>ClientOnly: ${result.status} ${result.data ?? "none"}</p></main>`
}
