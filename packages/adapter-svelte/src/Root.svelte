<script lang="ts">
  import { setContext } from "svelte"
  import { reportClientError, reportIslandError } from "hamur/adapter"
  import { APP_KEY, IDS_KEY, rootIds } from "./context.ts"
  import type { AppState } from "./context.ts"
  import { track } from "./store.ts"
  import type { Source } from "./store.ts"
  import Nest from "./Nest.svelte"

  // `island`: the element of the island this root is, whose failure is the island's, so the page stays.
  let { source, idPrefix = "", island }: { source: Source<AppState>; idPrefix?: string; island?: Element } = $props()
  setContext(APP_KEY, source)
  setContext(IDS_KEY, rootIds(idPrefix))
  const read = track(source)
  const components = $derived(read().components)
  const tree = $derived(read().tree)

  // No `failed` snippet: the server then renders no boundary and its errors still reach the error page.
  function onerror(error: unknown, reset: () => void): void {
    const before = source.get()
    queueMicrotask(() => {
      if (island) return reportIslandError(before.app, island, error, { render: true })
      reportClientError(before.app, error, { render: true })
      if (source.get() !== before) reset()
    })
  }
</script>

<svelte:boundary {onerror}>
  <Nest {components} top={tree} />
</svelte:boundary>
