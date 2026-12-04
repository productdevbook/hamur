import { useRoute, useSiteConfig } from "@hamur/adapter-react"

export default function TenantAbout() {
  const { params } = useRoute()
  const site = useSiteConfig()
  return <h1>{`About ${site.name} (${String(params.tenant)})`}</h1>
}
