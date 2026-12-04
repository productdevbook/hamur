import { useRoute } from "@hamur/adapter-react"

export default function DocsPage() {
  const { params } = useRoute()
  const segments = params.path as string[]
  return <p>{segments.join(" / ")}</p>
}
