import { useData } from "@hamur/adapter-react"
import { param, read } from "hamur/app"

const userName = ({ id }: { id: string }) => `User ${id}`

export const reads = { name: read(userName, { id: param("id") }) }

export default function Profile() {
  const { name } = useData(reads)
  return <p>{name}</p>
}
