import { useRoute } from "@hamur/adapter-html"

export const meta = { dynamicParams: false }

export const entries = [{ year: "2025" }, { year: "2026" }]

export default function Archive(): string {
  const { params } = useRoute()
  return `<main><h1>Archive ${params.year}</h1><p>Locale: ${params.locale}</p></main>`
}
