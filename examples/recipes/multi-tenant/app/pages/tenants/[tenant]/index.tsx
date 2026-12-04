import { Link, useRoute, useSiteConfig } from "@hamur/adapter-react"

export default function TenantHome() {
  const { params } = useRoute()
  const site = useSiteConfig()
  return (
    <main>
      <h1>{site.name}</h1>
      <p>{`Host ${String(params.tenant)}, canonical ${site.url}`}</p>
      <Link external to="/about">
        About
      </Link>
    </main>
  )
}
