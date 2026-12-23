<script lang="ts">
  import { ANNOUNCER_ASSERTIVE_ID, ANNOUNCER_POLITE_ID, createAnnouncer, hideAnnouncer } from "hamur/adapter"
  import { onMount } from "svelte"
  import { createSubscriber } from "svelte/reactivity"
  import { useHeldApp } from "./hooks/held-app.ts"

  const store = createAnnouncer(useHeldApp())
  const subscribe = createSubscriber((update) => store.subscribe(update))
  const regions = $derived.by(() => {
    subscribe()
    return store.get().regions
  })
  let polite: HTMLElement | undefined = $state()
  let assertive: HTMLElement | undefined = $state()
  onMount(() => {
    for (const element of [polite, assertive]) if (element) hideAnnouncer(element)
    return store.mount()
  })
</script>

<div bind:this={polite} id={ANNOUNCER_POLITE_ID} aria-live="polite" aria-atomic="true" role="status"
  >{regions.polite}</div
>
<div bind:this={assertive} id={ANNOUNCER_ASSERTIVE_ID} aria-live="assertive" aria-atomic="true" role="alert"
  >{regions.assertive}</div
>
