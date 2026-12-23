import { param, read, useData } from "@hamur/adapter-preact"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const { post } = useData(reads)
  return <h1>{post.slug}</h1>
}
