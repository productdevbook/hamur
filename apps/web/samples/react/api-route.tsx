import { useRoute, useRouter } from "@hamur/adapter-react"
import type { RouteValue, RouterApi } from "@hamur/adapter-react"

const title = (route: RouteValue) => `${route.name}: ${route.path}`

export default function Toolbar() {
  const route = useRoute()
  const router: RouterApi = useRouter()
  return (
    <div>
      <h1>{title(route)}</h1>
      <p>{String(route.params.slug ?? route.query.q ?? route.hash)}</p>
      <button type="button" onClick={() => router.back()}>
        Back
      </button>
      <button type="button" onClick={() => router.navigate("/search", { replace: true, scroll: false })}>
        Search
      </button>
      <button type="button" onMouseEnter={() => router.prefetch("/pricing")} onClick={() => router.replace("/pricing")}>
        Pricing
      </button>
    </div>
  )
}
