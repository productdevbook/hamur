<script module lang="ts">
  import { loadDashTeamBroken } from "#server"
  import { read } from "hamur/app"

  export const reads = { dashTeamBroken: read(loadDashTeamBroken) }
</script>

<p>Team Broken</p>
