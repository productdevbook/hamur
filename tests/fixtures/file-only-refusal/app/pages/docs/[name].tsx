import { useData } from "@hamur/adapter-react"

export default function Doc() {
  const { title } = useData<{ title: string }>()
  return <h1>{`refusal-docs-page-marker ${title}`}</h1>
}
