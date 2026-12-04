import { useData } from "@hamur/adapter-react"

export default function Profile() {
  const data = useData<{ name: string }>()
  return <p>{data.name}</p>
}
