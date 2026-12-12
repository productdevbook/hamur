<script module lang="ts">
  export const meta = { hydrate: "islands" }
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Only from "#app/islands/vue/Only"
</script>

<main>
  <h1>In the browser</h1>
  <Island component={Only} props={{ start: 1 }} on="only">
    {#snippet fallback()}
      <p id="only-vue-fallback">Loading vue</p>
    {/snippet}
  </Island>
</main>
