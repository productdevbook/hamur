<script lang="ts">
  import { ServerIsland } from "@hamur/adapter-svelte"
</script>

<article>
  <h1>Greeting</h1>
  <ServerIsland name="Greeting" props={{ who: "Grace" }}>
    {#snippet fallback()}<p id="greeting-fallback">Loading the greeting</p>{/snippet}
  </ServerIsland>
  <a id="to-home" href="/">Home</a>
</article>
