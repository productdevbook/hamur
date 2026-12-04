import { useLazyFetch } from "@hamur/adapter-html"

export default function LazyFetch(): string {
  const result = useLazyFetch<{ v: string }>("/api/slow")
  return `<main><p>Lazy fetch: ${result.status} pending=${result.pending} ${result.data?.v ?? "none"}</p></main>`
}
