import { param, read, useData, useRoute } from "@hamur/adapter-react"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const { title } = useData(reads).post
  return <h1 data-slug={String(useRoute().params.slug)}>{title}</h1>
}
