<script module lang="ts">
  import { loadK66Brief } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k66Brief: read(loadK66Brief) }
</script>

<main>
  <h1 id="k66-brief">K66 brief</h1>
</main>
