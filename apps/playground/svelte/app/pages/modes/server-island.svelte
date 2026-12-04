<script lang="ts">
  import { ServerIsland } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Server island</h1>
  <ServerIsland name="Cart">
    {#snippet fallback()}<p>Loading your cart</p>{/snippet}
  </ServerIsland>
</main>
