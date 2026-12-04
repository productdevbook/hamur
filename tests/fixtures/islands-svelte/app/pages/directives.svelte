<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Below from "../islands/Below.svelte"
  import Eager from "../islands/Eager.svelte"
  import Idle from "../islands/Idle.svelte"
  import Narrow from "../islands/Narrow.svelte"
  import Only from "../islands/Only.svelte"
</script>

<article>
  <h1>Directives</h1>
  <Island component={Eager} props={{ label: "eager" }} />
  <Island component={Idle} props={{ label: "idle" }} on="idle" />
  <Island component={Narrow} props={{ label: "narrow" }} on={{ media: "(max-width: 600px)" }} />
  <Island component={Only} props={{ label: "only" }} on="only">
    {#snippet fallback()}
      <p id="only-fallback">only-fallback</p>
    {/snippet}
  </Island>
  <div style="height: 3000px"></div>
  <Island component={Below} props={{ label: "below" }} on="visible" />
</article>
