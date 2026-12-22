<script module lang="ts">
  export const meta = { layout: "shelf" }
</script>

<script lang="ts">
  import { Link, useData } from "@hamur/adapter-svelte"
  import { reads } from "../../layouts/shelf.svelte"

  const data = useData(reads)
</script>

<main>
  <h1>First shelf</h1>
  <p>Visit {data.value.visit.run} of the shelf</p>
  <Link to="/shelf/second">Second</Link>
</main>
