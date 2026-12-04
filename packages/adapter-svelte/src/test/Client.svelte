<script lang="ts">
  import { ClientOnly } from "../index.ts"
</script>

<div>
  <ClientOnly>
    {#snippet fallback()}<i>wait</i>{/snippet}
    <b>now</b>
  </ClientOnly>
</div>
