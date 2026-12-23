<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { loadDashRedirects } from "#server"

  export const reads = { dashRedirects: read(loadDashRedirects) }
</script>

<h1>K61 redirects</h1>
