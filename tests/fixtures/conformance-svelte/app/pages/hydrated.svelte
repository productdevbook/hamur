<script lang="ts">
  import { useHydrated } from "@hamur/adapter-svelte"

  const hydrated = useHydrated()
</script>

<main>
  <h1>Hydrated</h1>
  <button disabled={!hydrated.current}>Ready</button>
</main>
