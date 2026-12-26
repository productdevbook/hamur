<script lang="ts">
  import {
    flushSync,
    getAllContexts,
    getContext,
    hydrate,
    mount,
    onDestroy,
    onMount,
    setContext,
    unmount,
  } from "svelte"
  import { failHydration, replayInteraction, whenTriggered } from "hamur/adapter"
  import { IDS_KEY, nextId } from "./contexts.ts"
  import type { Ids } from "./contexts.ts"
  import type { Lazy } from "./lazy-hydration.ts"

  let { lazy, onHydrated, ...rest }: { lazy: Lazy; onHydrated?: () => void } & Record<string, unknown> = $props()

  const parentIds = getContext<Ids | undefined>(IDS_KEY)
  if (parentIds) setContext(IDS_KEY, { base: `${nextId(parentIds)}-`, next: 0 })
  const contexts = getAllContexts()
  const html = lazy.html(rest, contexts)
  const controller = new AbortController()
  let wrapper: HTMLElement
  let instance: Record<string, unknown> | undefined

  let failure = $state.raw<{ error: unknown }>()
  $effect(() => {
    if (failure) throw failure.error
  })

  onMount(() => {
    const hydrating = html !== ""
    const ready = hydrating
      ? whenTriggered(wrapper, lazy.on, { ...lazy.options, signal: controller.signal }).then(lazy.load)
      : lazy.load()
    void ready.then(
      (component) => {
        if (controller.signal.aborted) return
        const mounting = { target: wrapper, props: rest, context: contexts }
        instance = hydrating ? hydrate(component, mounting) : mount(component, mounting)
        flushSync()
        onHydrated?.()
        replayInteraction(wrapper)
      },
      (error: unknown) => {
        if (controller.signal.aborted) return
        failHydration(wrapper)
        failure = { error }
      },
    )
  })

  onDestroy(() => {
    controller.abort()
    if (instance) void unmount(instance)
  })
</script>

<hamur-hydrate {...lazy.attributes} bind:this={wrapper}>
  <!-- svelte-ignore hydration_html_changed -->
  {@html html}
</hamur-hydrate>
