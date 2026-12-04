<script lang="ts">
  import { ServerIsland } from "@hamur/adapter-svelte"

  let count = $state(0)
</script>

<article>
  <h1>Server islands</h1>
  <button type="button" id="bump" onclick={() => count++}>{`bumped ${count}`}</button>
  <ServerIsland name="User">
    {#snippet fallback()}<p id="user-fallback">Loading the user</p>{/snippet}
  </ServerIsland>
  <a id="to-greeting" href="/greeting">Greeting</a>
</article>
