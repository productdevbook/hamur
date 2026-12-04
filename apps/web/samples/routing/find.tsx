import { useRoute } from "@hamur/adapter-react"

export default function Find() {
  const { query } = useRoute()
  return <h1>Results for {query.q}</h1>
}
