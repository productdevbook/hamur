<script lang="ts">
  import { untrack } from "svelte"
  import type { Snippet } from "svelte"
  import { clientFallback } from "hamur/adapter"
  import { originalOf, reviveError } from "./boundary-error.ts"
  import { useAppState } from "./contexts.ts"
  import FallbackEffect from "./FallbackEffect.svelte"

  let {
    children,
    fallback,
    onSsrError,
  }: { children?: Snippet; fallback?: Snippet; keepFallback?: boolean; onSsrError?: (error: unknown) => unknown } =
    $props()

  const id = $props.id()
  const read = useAppState("ClientFallback")
  const server = typeof window === "undefined"
  const ids = server
    ? undefined
    : untrack(() => (read().context.payload as { clientFallback?: unknown }).clientFallback)
  let retry = Array.isArray(ids) && ids.includes(id)

  const report = (error: unknown) => {
    if (server)
      clientFallback(
        untrack(() => read().app),
        id,
        originalOf(error) ?? reviveError(error),
        onSsrError,
      )
  }
  const render = (reset: () => void) => () => {
    if (!retry) return
    retry = false
    reset()
  }
</script>

<svelte:boundary>
  {@render children?.()}
  {#snippet failed(error, reset)}
    <FallbackEffect run={() => report(error)} after={render(reset)} />
    {@render fallback?.()}
  {/snippet}
</svelte:boundary>
