import { useHead, useRoute } from "@hamur/adapter-html"
import { escapeHtml } from "../utils/escape.ts"

export default function Home(): string {
  const route = useRoute()
  useHead({ title: "Home" })
  return `<main>
  <h1>html-basic</h1>
  <p>Route: ${escapeHtml(route.path)}</p>
</main>`
}
