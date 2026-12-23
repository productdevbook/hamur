<script lang="ts">
  import {
    ROUTE_ANNOUNCER_ID,
    announcerRole,
    createRouteAnnouncer,
    hideAnnouncer,
    type RouteAnnouncerPoliteness,
  } from "hamur/adapter"
  import { onMount } from "svelte"
  import { useRouteAnnouncer } from "./hooks/announcer.ts"
  import { useHeldApp } from "./hooks/held-app.ts"

  let {
    politeness,
    class: className,
    style,
  }: { politeness?: RouteAnnouncerPoliteness; class?: string; style?: string } = $props()
  const store = createRouteAnnouncer(useHeldApp())
  const announcer = useRouteAnnouncer()
  const key = {}
  let tick = $state(0)
  const owner = $derived.by(() => {
    void tick
    return store.claim(key, () => tick++)
  })
  let element: HTMLElement | undefined = $state()
  const live = $derived(politeness ?? announcer.politeness)
  onMount(() => () => store.release(key))
  $effect(() => {
    if (!owner) return
    if (!className && !style && element) hideAnnouncer(element)
    return store.mount()
  })
</script>

{#if owner}
  <div
    bind:this={element}
    id={ROUTE_ANNOUNCER_ID}
    aria-live={live}
    aria-atomic="true"
    role={announcerRole(live)}
    class={className}
    {style}>{announcer.message}</div
  >
{:else}
  <div aria-live="off" aria-atomic="true"></div>
{/if}
