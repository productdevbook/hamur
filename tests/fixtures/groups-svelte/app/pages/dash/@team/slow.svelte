<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ note: string }>()
</script>

<p>Team Slow {data.value?.note}</p>
