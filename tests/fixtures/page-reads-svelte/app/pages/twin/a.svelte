<script module lang="ts">
  import { read } from "@hamur/adapter-svelte"
  import { getVisit } from "#server"

  export const meta = { layout: false }

  export const reads = { visit: read(getVisit) }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"

  const data = useData(reads)
</script>

<main>
  <h1>Twin</h1>
  <p>Visit {data.value.visit.run} of the twin</p>
  <Link to="/twin/b">Other twin</Link>
</main>
