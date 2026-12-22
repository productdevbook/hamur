<script module lang="ts">
  import { loadK61Broken } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k61Broken: read(loadK61Broken) }
</script>

<h1>K61 broken ok</h1>
