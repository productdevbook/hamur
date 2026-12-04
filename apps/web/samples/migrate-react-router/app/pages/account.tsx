import { useData } from "@hamur/adapter-react"

export default function Account() {
  const { user } = useData<{ user: string }>()
  return <h1>{user}</h1>
}
