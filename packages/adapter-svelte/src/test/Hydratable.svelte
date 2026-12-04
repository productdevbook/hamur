<script>
  import { hydratable } from "svelte"
  const value = hydratable("csp", () => 42)
</script>

<p>{value}</p>
