import { param, read, useData } from "@hamur/adapter-solid"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const data = useData(reads)
  return <h1>{data().post.slug}</h1>
}
