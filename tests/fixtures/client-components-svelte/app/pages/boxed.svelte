<script lang="ts">
  import { ClientOnly } from "@hamur/adapter-svelte"
  import ClientMap from "../components/Map.client.svelte"
</script>

<main>
  <h1>Boxed</h1>
  <ClientOnly>
    {#snippet fallback()}<p>map-fallback</p>{/snippet}
    <ClientMap />
  </ClientOnly>
</main>
