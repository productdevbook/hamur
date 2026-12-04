<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ broken: boolean }>()
  if (data.value.broken) throw new Error("render broke")
</script>

<h1>Render page ok</h1>
