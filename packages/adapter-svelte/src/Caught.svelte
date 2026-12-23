<script lang="ts">
  import { untrack } from "svelte"
  import type { Component as SvelteComponent } from "svelte"
  import { routeBoundary } from "hamur/adapter"
  import type { RenderEntry } from "hamur/adapter"
  import { isRedirect, type ClearErrorOptions, type ErrorPageProps } from "hamur/app"
  import { isFailure, originalOf, reviveError } from "./boundary-error.ts"
  import { useAppState } from "./contexts.ts"
  import Rethrow from "./Rethrow.svelte"
  import Scoped from "./Scoped.svelte"

  let { entry, error, reset, thrown }: { entry: RenderEntry; error: unknown; reset: () => void; thrown: boolean } =
    $props()

  const read = useAppState("Boundary")
  const first = untrack(() => entry)
  const clearError = (options?: ClearErrorOptions) => read().app.error?.clear(options) ?? Promise.resolve()
  let loaded = $state(0)
  const resolve = () => {
    if (thrown)
      return {
        id: entry.id,
        component: entry.component,
        error: entry.props?.error as ErrorPageProps,
        props: entry.props ?? {},
      }
    const revived = reviveError(error)
    if (isFailure(revived) || isRedirect(revived)) throw revived
    const result = routeBoundary(read().context, entry, originalOf(error) ?? revived)
    if (!result) throw revived
    if (result.component instanceof Promise) void result.component.then(() => loaded++)
    const { id, component, error: shown } = result
    return { id, component, error: shown, props: { error: shown, clearError } }
  }
  const caught = $derived.by(() => {
    void loaded
    return untrack(resolve)
  })
  const Boundary = $derived(
    caught.component instanceof Promise ? undefined : (caught.component as SvelteComponent<any>),
  )

  $effect(() => {
    if (entry !== first) untrack(reset)
  })
</script>

{#if Boundary}
  <svelte:boundary>
    <Scoped error={caught.error} boundary={caught.id}>
      <Boundary {...caught.props} />
    </Scoped>
    {#snippet failed(thrown)}
      <Rethrow error={thrown} />
    {/snippet}
  </svelte:boundary>
{/if}
