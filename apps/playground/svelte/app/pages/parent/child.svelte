<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData<{ child: string }>()
</script>

<p>Child data: {data.value.child}</p>
