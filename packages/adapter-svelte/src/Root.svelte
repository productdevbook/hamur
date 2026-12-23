<script lang="ts">
  import { setContext } from "svelte"
  import { reportClientError } from "hamur/adapter"
  import { APP_KEY, IDS_KEY, rootIds } from "./contexts.ts"
  import type { AppState } from "./contexts.ts"
  import { track } from "./store.ts"
  import type { Source } from "./store.ts"
  import Nest from "./Nest.svelte"

  let { source, idPrefix = "" }: { source: Source<AppState>; idPrefix?: string } = $props()
  setContext(APP_KEY, source)
  setContext(IDS_KEY, rootIds(idPrefix))
  const read = track(source)
  const components = $derived(read().components)
  const tree = $derived(read().tree)

  // No `failed` snippet: the server then renders no boundary and its errors still reach the error page.
  function onerror(error: unknown, reset: () => void): void {
    const before = source.get()
    queueMicrotask(() => {
      reportClientError(before.app, error, { render: true })
      if (source.get() !== before) reset()
    })
  }
</script>

<svelte:boundary {onerror}>
  <Nest {components} top={tree} />
</svelte:boundary>
