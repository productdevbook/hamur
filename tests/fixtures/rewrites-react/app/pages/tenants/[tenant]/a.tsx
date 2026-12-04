import { Link, useRoute } from "@hamur/adapter-react"

export default function TenantA() {
  const route = useRoute()
  return (
    <main>
      <h1>{`Tenant ${String(route.params.tenant)} a`}</h1>
      <p>{`Path ${route.path}`}</p>
      <p>{`Mask ${route.mask ?? "none"}`}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
