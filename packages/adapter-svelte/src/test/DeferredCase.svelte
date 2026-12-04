<script lang="ts">
  import { useDeferred } from "../index.ts"

  let { promise }: { promise: Promise<string> } = $props()
  const deferred = useDeferred(promise)
</script>

{#if deferred.pending}<i>wait</i>{:else if deferred.error}<u>{deferred.error.message}</u>{:else}<b>{deferred.current}</b
  >{/if}
