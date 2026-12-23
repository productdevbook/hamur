import { param, read, useData, useHead, useState } from "@hamur/adapter-html"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Post(): string {
  const { post } = useData(reads)
  const likes = useState("likes", 0)
  useHead({ title: post.title })
  return `<article>
  <h1>${escape(post.title)}</h1>
  <p>${escape(likes.value)} likes</p>
</article>`
}
