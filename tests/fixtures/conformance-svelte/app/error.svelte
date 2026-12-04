<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"
  import type { ErrorPageProps } from "hamur/app"

  let { error }: { error: ErrorPageProps } = $props()

  const route = useRoute()
</script>

<main>
  <h1>Conformance error page</h1>
  <p>{error.status} {error.message}</p>
  <p>Route status: {route.status} mode: {route.renderMode} error: {route.error?.status ?? "none"}</p>
</main>
