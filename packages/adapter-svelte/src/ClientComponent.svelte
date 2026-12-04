<script lang="ts">
  import { getContext, onMount } from "svelte"
  import type { Component } from "svelte"
  import { CLIENT_ONLY } from "./client-only.ts"
  import type { ClientOnlyScope } from "./client-only.ts"

  let {
    server,
    ...rest
  }: { server: { load?: () => Promise<{ default: Component<Record<string, unknown>> }> } } & Record<string, unknown> =
    $props()
  const scope = getContext<ClientOnlyScope | undefined>(CLIENT_ONLY)
  let Loaded = $state.raw<Component<Record<string, unknown>>>()
  let failure = $state.raw<{ error: unknown }>()
  onMount(() => {
    server.load?.().then(
      (module) => {
        Loaded = module.default
      },
      (error: unknown) => {
        failure = { error }
      },
    )
  })
  // An effect's throw reaches the nearest boundary; a promise callback's does not.
  $effect(() => {
    if (failure) throw failure.error
  })
</script>

{#if Loaded}
  <Loaded {...rest} />
{:else if scope?.fallback}
  {@render scope.fallback()}
{/if}
