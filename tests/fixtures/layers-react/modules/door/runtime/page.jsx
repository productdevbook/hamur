import { useAsyncData } from "@hamur/adapter-react"
import { doorPing } from "#server"

export default function ModuleDoor() {
  const { data } = useAsyncData(doorPing)
  return <p id="door">{data}</p>
}
