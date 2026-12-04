import { useRoute } from "@hamur/adapter-html"

export default function RouteStatus(): string {
  const route = useRoute()
  return `<main><h1>Route status</h1><p>Route status: ${route.status} mode: ${route.renderMode} error: ${route.error?.status ?? "none"}</p></main>`
}
