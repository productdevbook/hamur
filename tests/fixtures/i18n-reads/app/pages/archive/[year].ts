import { useRoute } from "@hamur/adapter-html"

export const meta = { dynamicParams: false }

export const entries = [{ year: "2025" }, { year: "2026" }]

export default function Archive(): string {
  return `<main><h1>Archive ${useRoute().params.year}</h1></main>`
}
