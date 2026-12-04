<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { ServerIsland } from "@hamur/adapter-svelte"
</script>

<article>
  <h1>Lone</h1>
  <ServerIsland name="User">
    {#snippet fallback()}<p id="user-fallback">Loading the user</p>{/snippet}
  </ServerIsland>
</article>
