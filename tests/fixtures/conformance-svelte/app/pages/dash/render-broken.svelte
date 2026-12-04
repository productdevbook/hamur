<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ broken: boolean }>()
  if (data.value.broken) throw new Error("K61 render broke")
</script>

<h1>K61 render ok</h1>
