import { Link, useAsyncData, useHead, useRoute } from "@hamur/adapter-html"
import { getPost } from "#server"
import { escapeHtml } from "../../utils/escape.ts"

export default function Post(): string {
  const { params } = useRoute()
  const { data } = useAsyncData(getPost, () => ({ slug: String(params.slug) }))
  useHead({ title: data?.title ?? "Post" })
  return `<main>
  <h1>${escapeHtml(data?.title ?? "")}</h1>
  <p>Slug: ${escapeHtml(params.slug)}</p>
  <p>Loaded at ${escapeHtml(data?.loadedAt ?? "")}</p>
  ${Link({ to: "/", children: "Home" })}
</main>`
}
