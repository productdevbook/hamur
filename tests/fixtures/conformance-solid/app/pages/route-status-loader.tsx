import { useRoute, useRouter, read } from "@hamur/adapter-solid"
import { loadRouteStatusLoader } from "#server"

export const reads = { routeStatusLoader: read(loadRouteStatusLoader) }

export default function RouteStatusLoader() {
  const route = useRoute()
  const router = useRouter()
  return (
    <main>
      <h1>Route status loader</h1>
      <p>{`Route status: ${route().status} mode: ${route().renderMode} error: ${route().error?.status ?? "none"}`}</p>
      <button onClick={() => void router.navigate("/boom")}>Go boom</button>
      <button onClick={() => void router.navigate("/route-status-loader")}>Go teapot</button>
    </main>
  )
}
