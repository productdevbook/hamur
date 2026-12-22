import { Link, param, read, useData, useHead, useRoute } from "@hamur/adapter-html"
import { getPost } from "#server"
import { escapeHtml } from "../../utils/escape.ts"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default function Post(): string {
  const { params } = useRoute()
  const { post } = useData(reads)
  useHead({ title: post.title })
  return `<main>
  <h1>${escapeHtml(post.title)}</h1>
  <p>Slug: ${escapeHtml(params.slug)}</p>
  <p>Loaded at ${escapeHtml(post.loadedAt)}</p>
  ${Link({ to: "/", children: "Home" })}
</main>`
}
