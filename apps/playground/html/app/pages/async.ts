import { Link, useFetch } from "@hamur/adapter-html"

export default function Async(): string {
  const result = useFetch<{ value: string }>("/api/async")
  return `<main>
  <h1>Async: ${result.data?.value ?? "loading"}</h1>
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
