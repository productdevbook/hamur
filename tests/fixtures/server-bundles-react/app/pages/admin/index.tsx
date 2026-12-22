import { read, useData } from "@hamur/adapter-react"

const scope = globalThis as { __branchesLoaded?: string[] }
;(scope.__branchesLoaded ??= []).push("admin")

function readAdmin() {
  return { users: 3, marker: "admin-read-marker-530" }
}

export const reads = { admin: read(readAdmin) }

export default function Admin() {
  const { admin } = useData(reads)
  return <h1>{`Admin ${admin.users} users`}</h1>
}
