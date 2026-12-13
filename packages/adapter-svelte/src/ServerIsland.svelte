<script lang="ts">
  import { getContext } from "svelte"
  import type { Snippet } from "svelte"
  import { DiagnosticError, renderServerIsland, serverIslandProps } from "hamur/adapter"
  import { HAMUR_E4202 } from "hamur/diagnostics/adapter-svelte/HAMUR_E4202"
  import { APP_KEY, PENDING_ISLANDS_KEY } from "./context.ts"
  import type { AppState } from "./context.ts"
  import type { Source } from "./store.ts"
  import { settledIsland } from "./island-html.ts"

  let { name, props = {}, fallback }: { name: string; props?: Record<string, unknown>; fallback?: Snippet } = $props()
  const id = $props.id()
  const app = getContext<Source<AppState> | undefined>(APP_KEY)?.get().app
  if (!app) throw new DiagnosticError(HAMUR_E4202, { name: "ServerIsland" })
  // While hydrating, the server's element keeps its attributes and Svelte hydrates the fallback it wrote, so the spread is empty.
  const attributes =
    typeof document === "undefined"
      ? (settledIsland(
          renderServerIsland(app, id, name, props).attributes,
          getContext<Promise<void>[] | undefined>(PENDING_ISLANDS_KEY),
        ) ?? {})
      : app.asyncData.hydrating
        ? {}
        : { name, ...(Object.keys(props).length ? { props: serverIslandProps(name, props) } : {}) }
</script>

<hamur-server-island {...attributes}>{@render fallback?.()}</hamur-server-island>
