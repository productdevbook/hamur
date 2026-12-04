import { useData, useRoute } from "@hamur/adapter-react"

export default function Post() {
  const { title } = useData<{ title: string }>()
  return <h1 data-slug={String(useRoute().params.slug)}>{title}</h1>
}
