<script lang="ts">
  import { Navigate } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Navigate state</h1>
  <Navigate to="/navigate-state-target" state={{ from: "old" }} />
</main>
