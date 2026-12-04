<script lang="ts">
  import { useApp, useNavigation, useRoute, useRuntimeConfig } from "@hamur/adapter-svelte"

  const runtime = useRuntimeConfig()
  const navigation = useNavigation()
  const app = useApp()
  const route = useRoute()
</script>

<main>
  <p>Runtime config: {runtime.public.site}</p>
  <p>Base URL: {runtime.app.baseURL}</p>
  <p>Theme: {runtime.public.theme}</p>
  <p>Navigation: {navigation.state}</p>
  <p>App site: {app.config.public.site}</p>
  <p>Adapter hook: {app.state.get("adapterHook")}</p>
  <p>Full path: {route.fullPath}</p>
  <p>Matched: {route.matched.map((match) => `${match.name}:${match.path}`).join(",")}</p>
  <pre>{JSON.stringify(route.matched)}</pre>
</main>
