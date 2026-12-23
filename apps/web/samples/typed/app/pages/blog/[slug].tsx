import { param, read, useData, useRoute } from "@hamur/adapter-react"
import { getPost } from "#server"
import { reads as blogReads } from "../blog.tsx"
import type { Route } from "./+types/[slug]"

export type Errors = { 404: { slug: string } }

export const reads = { post: read(getPost, { id: param("slug") }) }

export default function Post() {
  const { params } = useRoute<Route.Name>()
  const { post } = useData(reads)
  const { blog } = useData(blogReads)
  return (
    <h1>
      {blog.section}, {params.slug}: {post.title}, published {post.publishedAt.getFullYear()}
    </h1>
  )
}
