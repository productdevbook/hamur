import { useAsyncData } from "@hamur/adapter-react"
import { documentEvents } from "../realtime/broadcast-document.ts"

export default function Title({ id }: { id: string }) {
  const { data } = useAsyncData(documentEvents, { id })
  return <h1>{data?.title ?? "Untitled"}</h1>
}
