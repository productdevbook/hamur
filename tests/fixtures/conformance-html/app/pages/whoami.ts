import { useFetch } from "@hamur/adapter-html"

export default function Whoami(): string {
  const result = useFetch<{ cookie: string | null }>("/api/whoami")
  return `<main><h1>Cookie: ${result.data?.cookie ?? "none"}</h1></main>`
}
