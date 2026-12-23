import { param, read, useData, useHead, useSeoMeta } from "@hamur/adapter-react"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Post() {
  const { post } = useData(reads)
  useHead({
    title: post.title,
    jsonLd: {
      "@type": "BlogPosting",
      "@id": `https://example.com/blog/${post.id}#article`,
      headline: post.title,
    },
  })
  useSeoMeta({ description: post.body, ogType: "article" })
  return <h1>{post.title}</h1>
}
