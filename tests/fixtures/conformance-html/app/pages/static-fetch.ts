import { useFetch, useState } from "@hamur/adapter-html"

export default function StaticFetch(): string {
  const result = useFetch<number>("/api/n")
  const k48 = useState("k48", () => (import.meta.server ? "from-build" : "from-client"))
  return `<main><p>Fetch: ${result.data ?? "none"}</p><p>State: ${k48.value}</p></main>`
}
