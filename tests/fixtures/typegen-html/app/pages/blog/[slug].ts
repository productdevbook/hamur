import { useData } from "@hamur/adapter-html"
import type { Route } from "./+types/[slug]"

export default function Post(): string {
  const data = useData<Route.Name>()
  return `<h1>${data.slug}</h1>`
}
