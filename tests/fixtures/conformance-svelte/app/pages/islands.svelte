<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Counter from "../islands/Counter.svelte"
  import Only from "../islands/Only.svelte"
</script>

<article>
  <h1>K70 islands</h1>
  <Island component={Only} on="only">
    {#snippet fallback()}
      <p id="k70-only-fallback">K70 only fallback</p>
    {/snippet}
  </Island>
  <div style="height: 3000px"></div>
  <Island component={Counter} props={{ start: 0 }} on="visible" />
</article>
