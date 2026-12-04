<script lang="ts">
  import { useHydrated } from "@hamur/adapter-svelte"

  const hydrated = useHydrated()
</script>

<p>{hydrated.current ? new Date().toLocaleTimeString() : "--:--"}</p>
