import { useRoute, read } from "@hamur/adapter-html"
import { loadRouteStatusLoader } from "#server"

export const reads = { routeStatusLoader: read(loadRouteStatusLoader) }

export default function RouteStatusLoader(): string {
  const route = useRoute()
  return `<main><h1>Route status loader</h1><p>Route status: ${route.status} mode: ${route.renderMode} error: ${route.error?.status ?? "none"}</p></main>`
}
