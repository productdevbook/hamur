<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Own from "../islands/Own.svelte"
</script>

<main>
  <h1>Mine</h1>
  <Island component={Own} props={{ start: 1 }} on={"only"}>
    {#snippet fallback()}
      <p id="own-fallback">Loading own</p>
    {/snippet}
  </Island>
</main>
