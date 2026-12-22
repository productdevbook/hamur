<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getVisit } from "#server"

  export const meta = { ssr: false, layout: false }

  export const reads = { visit: read(getVisit) }

  document.documentElement.dataset.browser = "loaded"
</script>

<main>
  <h1>Browser</h1>
</main>
