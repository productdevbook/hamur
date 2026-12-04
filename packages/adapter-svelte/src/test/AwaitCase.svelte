<script lang="ts">
  import { Await } from "../index.ts"

  let { resolve }: { resolve: Promise<string> } = $props()
</script>

<Await {resolve}>
  {#snippet fallback()}<i>loading</i>{/snippet}
  {#snippet error(reason)}<u>{reason.message}</u>{/snippet}
  {#snippet children(value)}<b>{value}</b>{/snippet}
</Await>
