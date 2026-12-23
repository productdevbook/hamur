import { param, read, useData } from "@hamur/adapter-html"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post(): string {
  const { post } = useData(reads)
  return `<h1>${post.slug}</h1>`
}
