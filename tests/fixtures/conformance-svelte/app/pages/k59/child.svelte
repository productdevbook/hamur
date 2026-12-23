<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { loadK59Child } from "#server"

  export const meta = { layout: "k59" }

  export const reads = { k59Child: read(loadK59Child) }
</script>

<p>K59 child page</p>
