import { useRuntimeConfig } from "@hamur/adapter-react"

export default function Header() {
  const { public: site, app } = useRuntimeConfig()
  return (
    <header data-theme={String(site.theme)}>
      <a href={app.baseURL}>{String(site.siteName)}</a>
    </header>
  )
}
