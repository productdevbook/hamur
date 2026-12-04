import { useData } from "@hamur/adapter-react"

export default function Next() {
  const { line } = useData<{ line: string }>()
  return <h1>{line}</h1>
}
