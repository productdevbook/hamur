<script lang="ts">
  import { ServerIsland } from "@hamur/adapter-svelte"
</script>

<article>
  <h1>K70 server island</h1>
  <ServerIsland name="User" props={{ id: 1 }}>
    {#snippet fallback()}<p id="k70-user-fallback">K70 user loading</p>{/snippet}
  </ServerIsland>
</article>
