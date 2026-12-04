<script lang="ts" generics="T">
  import { settledOf } from "hamur/adapter"
  import type { Snippet } from "svelte"
  import Rethrow from "./Rethrow.svelte"

  let {
    resolve,
    children,
    error,
  }: { resolve: T; children?: Snippet<[Awaited<T>]>; fallback?: Snippet; error?: Snippet<[Error]> } = $props()

  const isThenable = (value: unknown): value is PromiseLike<unknown> =>
    typeof (value as { then?: unknown } | null)?.then === "function"
  const settled = $derived(
    isThenable(resolve) ? settledOf(resolve) : ({ status: "fulfilled", value: resolve } as const),
  )

  if ((import.meta as { dev?: boolean }).dev === true && !children)
    console.warn("Await has nothing to render for its value")
</script>

{#if settled?.status === "fulfilled"}
  {@render children?.(settled.value as Awaited<T>)}
{:else if settled?.status === "rejected"}
  {#if error}
    {@render error(settled.reason as Error)}
  {:else}
    <Rethrow error={settled.reason} />
  {/if}
{:else}
  <!-- a `pending` snippet would be rendered instead of the content on the server, so the boundary has none and the fallback is not shown -->
  <svelte:boundary>
    {@render children?.((await resolve) as Awaited<T>)}
    {#snippet failed(reason)}
      {#if error}
        {@render error(reason as Error)}
      {:else}
        <Rethrow error={reason} />
      {/if}
    {/snippet}
  </svelte:boundary>
{/if}
