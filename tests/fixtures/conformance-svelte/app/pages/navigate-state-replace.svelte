<script lang="ts">
  import { Navigate } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Navigate state replace</h1>
  <Navigate to="/navigate-state-target" replace state={{ from: "old" }} />
</main>
