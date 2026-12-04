import { useRoute } from "@hamur/adapter-react"

export default function Tenant() {
  const route = useRoute()
  return (
    <main>
      <h1>{`Tenant ${String(route.params.host)}`}</h1>
      <p>{`Mask ${route.mask ?? "none"}`}</p>
    </main>
  )
}
