<script module lang="ts">
  import { loadBoom } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { boom: read(loadBoom) }
</script>

<main>
  <h1>Never</h1>
</main>
