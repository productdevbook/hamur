<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { loadMatchesChild } from "#server"

  export const meta = { layout: "matches" }

  export const reads = { matchesChild: read(loadMatchesChild) }
</script>

<p>Matches child page</p>
