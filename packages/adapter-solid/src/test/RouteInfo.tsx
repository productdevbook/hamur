import { useRoute } from "../index.ts"

export default function RouteInfo() {
  const route = useRoute()
  return (
    <p>
      {route().name} {route().path} {route().params.slug}
    </p>
  )
}
