import { useApp, useNavigation, useRoute, useRuntimeConfig } from "@hamur/adapter-solid"

export default function AppInfo() {
  const runtime = useRuntimeConfig()
  const navigation = useNavigation()
  const app = useApp()
  const route = useRoute()
  return (
    <main>
      <p>{`Runtime config: ${String(runtime.public.site)}`}</p>
      <p>{`Base URL: ${runtime.app.baseURL}`}</p>
      <p>{`Theme: ${String(runtime.public.theme)}`}</p>
      <p>{`Navigation: ${navigation().state}`}</p>
      <p>{`App site: ${String(app.config.public.site)}`}</p>
      <p>{`Adapter hook: ${String(app.state.get("adapterHook"))}`}</p>
      <p>{`Full path: ${route().fullPath}`}</p>
      <p>{`Matched: ${route()
        .matched.map((match) => `${match.name}:${match.path}`)
        .join(",")}`}</p>
      <pre>{JSON.stringify(route().matched)}</pre>
    </main>
  )
}
