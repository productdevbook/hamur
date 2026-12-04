import { useData, useRoute } from "@hamur/adapter-react"
import type { Route } from "./+types/[slug]"

export type Errors = { 404: { slug: string } }

export default function Post() {
  const { params } = useRoute<Route.Name>()
  const data = useData<Route.Name>()
  return (
    <h1>
      {params.slug}: {data.post.title}, published {data.post.publishedAt.getFullYear()}
    </h1>
  )
}
