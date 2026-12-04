import { useAsyncData } from "@hamur/adapter-react"
import { getUser } from "#server"

export default function User() {
  const { data } = useAsyncData(getUser)
  return <p id="user">{JSON.stringify(data)}</p>
}
