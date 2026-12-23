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
  import { replayInteraction, whenTriggered } from "hamur/adapter"
  import { APP_KEY, IDS_KEY, nextId } from "./contexts.ts"
  import type { AppState, Ids } from "./contexts.ts"
  import type { Source } from "./store.ts"
  import type { Lazy } from "./lazy-hydration.ts"

  let { lazy, onHydrated, ...rest }: { lazy: Lazy; onHydrated?: () => void } & Record<string, unknown> = $props()

  const parentIds = getContext<Ids | undefined>(IDS_KEY)
  if (parentIds) setContext(IDS_KEY, { base: `${nextId(parentIds)}-`, next: 0 })
  const contexts = getAllContexts()
  const app = getContext<Source<AppState> | undefined>(APP_KEY)?.get().app
  const html = lazy.html(rest, contexts, app)
  const controller = new AbortController()
  let wrapper: HTMLElement
  let instance: Record<string, unknown> | undefined

  onMount(() => {
    const hydrating = wrapper.firstElementChild !== null || (wrapper.textContent ?? "") !== ""
    const ready = hydrating
      ? whenTriggered(wrapper, lazy.on, { ...lazy.options, signal: controller.signal }).then(lazy.load)
      : lazy.load()
    void ready.then((component) => {
      if (controller.signal.aborted) return
      const mounting = { target: wrapper, props: rest, context: contexts }
      instance = hydrating ? hydrate(component, mounting) : mount(component, mounting)
      flushSync()
      onHydrated?.()
      replayInteraction(wrapper)
    })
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
