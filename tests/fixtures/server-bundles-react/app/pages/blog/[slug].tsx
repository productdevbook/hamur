import { param, read, useData } from "@hamur/adapter-react"

const scope = globalThis as { __branchesLoaded?: string[] }
;(scope.__branchesLoaded ??= []).push("blog")

function readPost({ slug }: { slug: string }) {
  return { title: `Post ${slug}`, marker: "blog-read-marker-530" }
}

export const reads = { post: read(readPost, { slug: param("slug") }) }

export default function Post() {
  const { post } = useData(reads)
  return <h1>{post.title}</h1>
}
