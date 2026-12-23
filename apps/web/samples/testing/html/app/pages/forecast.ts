import { useFetch } from "@hamur/adapter-html"

export default function Forecast(): string {
  const { data } = useFetch<{ summary: string }>("/api/forecast")
  return `<main>
  <p id="summary">${data?.summary ?? ""}</p>
</main>`
}
