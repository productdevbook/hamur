import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../utils/escape.ts"

export default function Home(): string {
  const { title, intro, note } = useData<{ title: string; intro: string; note: string }>()
  useHead({ title })
  return `<main>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(intro)}</p>
  <p class="note">${escapeHtml(note)}</p>
</main>`
}
