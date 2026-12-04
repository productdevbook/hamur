import { useAsyncData } from "@hamur/adapter-react"
import { doorPing, getBasePost, getLocal, getPost, same } from "#server"

export default function Door() {
  const { data: local } = useAsyncData(getLocal)
  const { data: post } = useAsyncData(getPost)
  const { data: alias } = useAsyncData(getBasePost)
  const { data: mine } = useAsyncData(same)
  const { data: ping } = useAsyncData(doorPing)
  return (
    <form action={getLocal.url}>
      <p id="door">{[local, post, alias, mine, ping].join(" / ")}</p>
    </form>
  )
}
