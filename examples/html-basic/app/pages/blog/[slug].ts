import { Link, useData, useHead, useRoute } from "@hamur/adapter-html"
import { escapeHtml } from "../../utils/escape.ts"
import type { Route } from "./+types/[slug]"

export default function Post(): string {
  const { params } = useRoute()
  const data = useData<Route.Name>()
  useHead({ title: data.title })
  return `<main>
  <h1>${escapeHtml(data.title)}</h1>
  <p>Slug: ${escapeHtml(params.slug)}</p>
  <p>Loaded at ${escapeHtml(data.loadedAt)}</p>
  ${Link({ to: "/", children: "Home" })}
</main>`
}
