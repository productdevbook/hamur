<script module>
  export const meta = { layout: "counter" }
</script>

<script lang="ts">
  import { Link } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Quick page</h1>
  <Link to="/slow">Slow</Link>
  <Link to="/brisk">Brisk</Link>
</main>
