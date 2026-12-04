import { useData } from "@hamur/adapter-preact"
import type { Route } from "./+types/[slug]"

export default function Post() {
  const data = useData<Route.Name>()
  return <h1>{data.slug}</h1>
}
