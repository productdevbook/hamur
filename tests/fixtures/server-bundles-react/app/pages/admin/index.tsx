import { useData } from "@hamur/adapter-react"

const scope = globalThis as { __branchesLoaded?: string[] }
;(scope.__branchesLoaded ??= []).push("admin")

export default function Admin() {
  const data = useData<{ users: number }>()
  return <h1>{`Admin ${data.users} users`}</h1>
}
