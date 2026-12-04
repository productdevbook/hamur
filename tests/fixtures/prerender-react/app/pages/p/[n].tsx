import { useFetch } from "@hamur/adapter-react"

export default function Numbered() {
  const { data } = useFetch<{ items: string[] }>("/api/nav")
  return <h1 data-nav={data?.items.join(",")}>Page</h1>
}
