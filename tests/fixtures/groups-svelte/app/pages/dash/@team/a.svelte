<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"

  function readTeam() {
    return { note: "slot a data" }
  }

  export const reads = { team: read(readTeam) }
</script>

<script lang="ts">
  import { useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<p>Team A {data.value.team.note}</p>
