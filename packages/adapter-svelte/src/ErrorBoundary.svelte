<script lang="ts">
  import type { Snippet } from "svelte"
  import type { ErrorBoundaryFallbackProps } from "hamur/adapter"
  import { reviveError } from "./boundary-error.ts"

  let { children, fallback }: { children?: Snippet; fallback?: Snippet<[ErrorBoundaryFallbackProps]> } = $props()
</script>

<svelte:boundary>
  {@render children?.()}
  {#snippet failed(error, reset)}
    {@render fallback?.({ error: reviveError(error), reset })}
  {/snippet}
</svelte:boundary>
