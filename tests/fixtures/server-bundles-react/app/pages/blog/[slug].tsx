import { useData } from "@hamur/adapter-react"

const scope = globalThis as { __branchesLoaded?: string[] }
;(scope.__branchesLoaded ??= []).push("blog")

export default function Post() {
  const data = useData<{ title: string }>()
  return <h1>{data.title}</h1>
}
