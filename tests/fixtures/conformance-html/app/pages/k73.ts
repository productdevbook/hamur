import { useAsyncData } from "@hamur/adapter-html"
import { k73GoAway } from "#server"

export default function K73(): string {
  const { data } = useAsyncData(k73GoAway)
  return `<main><h1>K73</h1><p>Data: ${data ?? "none"}</p></main>`
}
