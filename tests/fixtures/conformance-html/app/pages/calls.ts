import { Link, useFetch } from "@hamur/adapter-html"

export default function Calls(): string {
  const result = useFetch<{ calls: number }>("/api/count")
  return `<main><h1>Calls</h1><p>Calls: ${result.data?.calls ?? "loading"}</p><p>Status: ${result.status}</p>${Link({ to: "/about", children: "About" })}</main>`
}
