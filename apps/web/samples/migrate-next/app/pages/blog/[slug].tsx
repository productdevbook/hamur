import { useData } from "@hamur/adapter-react"

export default function Post() {
  const { post } = useData<{ post: { slug: string; title: string } }>()
  return <h1>{post.title}</h1>
}
