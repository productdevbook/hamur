import { Link, useData, useRoute, param, read } from "@hamur/adapter-html"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post(): string {
  const { params, path } = useRoute()
  const { post } = useData(reads)
  return `<main>
  <h1>Post ${params.slug}</h1>
  <p>Route: ${path}</p>
  <p>Data: ${post.title} at ${post.at}</p>
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
