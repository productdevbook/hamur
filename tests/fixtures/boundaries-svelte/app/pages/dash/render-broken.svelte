<script module lang="ts">
  import { loadRenderBroken } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { renderBroken: read(loadRenderBroken) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
  if (data.value.renderBroken.broken) throw new Error("render broke")
</script>

<h1>Render page ok</h1>
