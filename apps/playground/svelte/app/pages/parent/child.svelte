<script module lang="ts">
  import { loadParentChild } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { page: read(loadParentChild) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<p>Child data: {data.value.page.child}</p>
