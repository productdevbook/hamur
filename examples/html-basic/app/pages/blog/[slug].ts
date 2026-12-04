import { Link, useData, useHead, useRoute } from "@hamur/adapter-html"
import { escapeHtml } from "../../utils/escape.ts"

export default function Post(): string {
  const { params } = useRoute()
  const data = useData<{ title: string; loadedAt: string }>()
  useHead({ title: data.title })
  return `<main>
  <h1>${escapeHtml(data.title)}</h1>
  <p>Slug: ${escapeHtml(params.slug)}</p>
  <p>Loaded at ${escapeHtml(data.loadedAt)}</p>
  ${Link({ to: "/", children: "Home" })}
</main>`
}
