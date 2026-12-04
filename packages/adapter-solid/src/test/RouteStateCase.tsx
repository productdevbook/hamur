import { useRoute } from "../index.ts"

export default function RouteStateCase() {
  const route = useRoute()
  return <p>{`${route().status}|${route().renderMode}|${route().error?.status ?? "none"}`}</p>
}
