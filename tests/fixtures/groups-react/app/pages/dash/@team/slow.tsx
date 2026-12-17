import { useData } from "@hamur/adapter-react"

export default function TeamSlow() {
  const data = useData<{ note: string }>()
  return <p>{`Team Slow ${data?.note}`}</p>
}
