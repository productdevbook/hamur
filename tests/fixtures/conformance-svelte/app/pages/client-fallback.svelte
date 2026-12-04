<script lang="ts">
  import { ClientFallback } from "@hamur/adapter-svelte"
  import ServerThrower from "../components/ServerThrower.svelte"
</script>

<main>
  <h1>Client fallback</h1>
  <ClientFallback>
    {#snippet fallback()}<p>ssr-fallback</p>{/snippet}
    <ServerThrower />
  </ClientFallback>
</main>
