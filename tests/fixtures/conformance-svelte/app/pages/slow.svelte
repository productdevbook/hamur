<script module lang="ts">
  import { loadK61Slow } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k61Slow: read(loadK61Slow) }
</script>

<h1 id="slow">K61 slow</h1>
