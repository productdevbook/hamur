<script lang="ts">
  import { useRoute } from "@hamur/adapter-svelte"

  const route = useRoute()
</script>

<main>
  <h1>Navigate state target</h1>
  <p>State from: {route.state.from ?? "none"}</p>
</main>
