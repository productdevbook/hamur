<script lang="ts">
  import { ClientOnly, DevOnly } from "@hamur/adapter-svelte"
</script>

<main>
  <h1>Client parts</h1>
  <ClientOnly>
    {#snippet fallback()}<p>client-fallback</p>{/snippet}
    <p>client-children</p>
  </ClientOnly>
  <DevOnly>
    {#snippet fallback()}<p>dev-fallback</p>{/snippet}
    <p>DEVONLY_MARKER_C610</p>
  </DevOnly>
</main>
