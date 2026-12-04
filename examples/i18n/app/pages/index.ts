import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../utils/escape.ts"
import type { Route } from "./+types/index"

export default function Home(): string {
  const { title, intro, note } = useData<Route.Name>()
  useHead({ title })
  return `<main>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(intro)}</p>
  <p class="note">${escapeHtml(note)}</p>
</main>`
}
