import { useData } from "@hamur/adapter-react"

export default function TeamA() {
  const data = useData<{ note: string }>()
  return <p>{`Team A ${data?.note}`}</p>
}
