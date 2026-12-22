<script module lang="ts">
  import { loadDashFatal } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { dashFatal: read(loadDashFatal) }
</script>

<h1>K61 fatal</h1>
