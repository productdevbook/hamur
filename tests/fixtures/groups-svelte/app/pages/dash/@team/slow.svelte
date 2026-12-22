<script module lang="ts">
  import { loadDashTeamSlow } from "#server"
  import { read } from "@hamur/adapter-svelte"

  export const reads = { dashTeamSlow: read(loadDashTeamSlow) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<p>Team Slow {data.value.dashTeamSlow.note}</p>
