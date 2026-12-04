<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ note: string }>()
</script>

<p>Team A {data.value?.note}</p>
