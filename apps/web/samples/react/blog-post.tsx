import { useRoute } from "@hamur/adapter-react"

export default function BlogPost() {
  const { params } = useRoute()
  return <h1>Post {params.slug}</h1>
}
