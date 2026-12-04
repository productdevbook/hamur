import { useFetch } from "@hamur/adapter-html"

export default function CookieSsr(): string {
  const result = useFetch<{ ok: boolean }>("/api/k37")
  return `<main><h1>OK: ${result.data?.ok ?? "loading"}</h1></main>`
}
