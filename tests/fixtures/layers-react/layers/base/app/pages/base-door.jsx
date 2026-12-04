import { useAsyncData } from "@hamur/adapter-react"
import { getPost, onlyLayer, same } from "#server"

export default function BaseDoor() {
  const { data: post } = useAsyncData(getPost)
  const { data: only } = useAsyncData(onlyLayer)
  const { data: mine } = useAsyncData(same)
  return <p id="door">{[post, only, mine].join(" / ")}</p>
}
