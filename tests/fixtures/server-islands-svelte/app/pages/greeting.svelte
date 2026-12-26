<script lang="ts">
  import { ServerIsland } from "@hamur/adapter-svelte"
  let who = $state("Grace")
</script>

<article>
  <h1>Greeting</h1>
  <button onclick={() => (who = "Ada")}>Change greeting</button>
  {#if who === "Ada"}<p>Selected {who}</p>{/if}
  <ServerIsland name="Greeting" props={{ who }}>
    {#snippet fallback()}<p id="greeting-fallback">Loading the greeting</p>{/snippet}
  </ServerIsland>
  <a id="to-home" href="/">Home</a>
</article>
