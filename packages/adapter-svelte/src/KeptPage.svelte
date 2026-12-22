<script lang="ts" module>
  import type { KeptUnit } from "hamur/adapter"
  import type { AppState, routeValue } from "./context.ts"

  const keptStates = new WeakMap<KeptUnit, AppState>()

  /** The app state a kept unit renders with while hidden: the route, payload and tree it was last shown with. */
  function keptState(route: typeof routeValue, state: AppState, unit: KeptUnit): AppState {
    let own = keptStates.get(unit)
    if (!own) {
      const {
        data = {},
        reads,
        handlerState,
      } = unit.payload as {
        data?: Record<string, unknown>
        reads?: Record<string, unknown>
        handlerState?: unknown
      }
      keptStates.set(
        unit,
        (own = {
          ...state,
          route: route({ route: unit.route, payload: unit.payload, tree: unit.tree, app: state.app }),
          components: unit.tree.components,
          data,
          reads,
          handlerState,
          tree: unit.tree,
        }),
      )
    }
    return own
  }
</script>

<script lang="ts">
  import { getContext, onDestroy, setContext, untrack } from "svelte"
  import type { Snippet } from "svelte"
  import type { Source } from "./store.ts"
  import type { Activation } from "hamur/adapter"
  import type { KeepAliveBase } from "./keepalive.ts"

  let { name, unit, base, children }: { name: string; unit?: KeptUnit; base: KeepAliveBase; children: Snippet } =
    $props()
  const { APP_KEY, ACTIVATION_KEY, routeValue, activation, detach, setHidden } = base
  const parent = getContext<Source<AppState>>(APP_KEY)
  setContext<Source<AppState>>(APP_KEY, {
    get: () => (unit ? keptState(routeValue, parent.get(), unit) : parent.get()),
    set: parent.set,
    subscribe: parent.subscribe,
  })
  const own = activation(
    getContext<Activation | undefined>(ACTIVATION_KEY),
    untrack(() => unit !== undefined),
  )
  setContext(ACTIVATION_KEY, own)
  $effect(() => setHidden(own, unit !== undefined))
  onDestroy(() => detach(own))
</script>

<div data-hamur-keepalive={name} hidden={unit !== undefined} style={unit ? undefined : "display:contents"}
  >{@render children()}</div
>
