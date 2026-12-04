import { useRoute } from "@hamur/adapter-react"

export default function Post() {
  return <h1>Post {String(useRoute().params.slug)}</h1>
}
