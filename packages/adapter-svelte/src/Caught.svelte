<script lang="ts">
  import { untrack } from "svelte"
  import type { Component as SvelteComponent } from "svelte"
  import { routeBoundary } from "hamur/adapter"
  import type { RenderEntry } from "hamur/adapter"
  import { isRedirect, type ClearErrorOptions, type ErrorPageProps } from "hamur/app"
  import { isFailure, originalOf, reviveError } from "./boundary-error.ts"
  import { useAppState } from "./context.ts"
  import Rethrow from "./Rethrow.svelte"
  import Scoped from "./Scoped.svelte"

  let { entry, error, reset, thrown }: { entry: RenderEntry; error: unknown; reset: () => void; thrown: boolean } =
    $props()

  const read = useAppState("Boundary")
  const first = untrack(() => entry)
  const clearError = (options?: ClearErrorOptions) => read().app.error?.clear(options) ?? Promise.resolve()
  const caught = untrack(() => {
    if (thrown)
      return { component: entry.component, error: entry.props?.error as ErrorPageProps, props: entry.props ?? {} }
    const revived = reviveError(error)
    if (isFailure(revived) || isRedirect(revived)) throw revived
    const result = routeBoundary(read().context, entry, originalOf(error) ?? revived)
    if (!result) throw revived
    return { component: result.component, error: result.error, props: { error: result.error, clearError } }
  })
  const Boundary = caught.component as SvelteComponent<any>

  $effect(() => {
    if (entry !== first) untrack(reset)
  })
</script>

<svelte:boundary>
  <Scoped error={caught.error}>
    <Boundary {...caught.props} />
  </Scoped>
  {#snippet failed(thrown)}
    <Rethrow error={thrown} />
  {/snippet}
</svelte:boundary>
