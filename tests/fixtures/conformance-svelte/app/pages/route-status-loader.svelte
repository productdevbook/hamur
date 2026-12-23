<script module lang="ts">
  import { loadRouteStatusLoader } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { routeStatusLoader: read(loadRouteStatusLoader) }
</script>

<script lang="ts">
  import { useRoute, useRouter } from "@hamur/adapter-svelte"

  const route = useRoute()
  const router = useRouter()
</script>

<main>
  <h1>Route status loader</h1>
  <p>Route status: {route.status} mode: {route.renderMode} error: {route.error?.status ?? "none"}</p>
  <button onclick={() => void router.navigate("/boom")}>Go boom</button>
  <button onclick={() => void router.navigate("/route-status-loader")}>Go teapot</button>
</main>
