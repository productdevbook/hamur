<script module lang="ts">
  import { loadK61RenderBroken } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { k61RenderBroken: read(loadK61RenderBroken) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const loaded = useData(reads)
  const data = {
    get value() {
      return loaded.value.k61RenderBroken
    },
  }
  if (data.value.broken) throw new Error("K61 render broke")
</script>

<h1>K61 render ok</h1>
