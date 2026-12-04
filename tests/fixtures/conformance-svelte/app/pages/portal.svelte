<script lang="ts">
  import { ClientOnly } from "@hamur/adapter-svelte"
  import PortalModal from "../components/PortalModal.svelte"
</script>

<main>
  <h1>Portal</h1>
  <ClientOnly>
    <PortalModal />
  </ClientOnly>
</main>
