import type {
  Accessor,
  Component,
  Context,
  createComponent,
  createEffect,
  createMemo,
  mapArray,
  onCleanup,
  untrack,
  useContext,
} from "solid-js"
import type { JSX, dynamic } from "@solidjs/web"
import type { KeptUnit } from "hamur/adapter"
import type { Activation, activation, detach, setHidden } from "hamur/adapter"
import type { AppState, Props, routeValue } from "./context.ts"

/** What the outlet takes from the adapter's base: this module imports nothing at run time, so loading it splits no chunk of the base. */
export interface KeepAliveBase {
  createComponent: typeof createComponent
  createEffect: typeof createEffect
  createMemo: typeof createMemo
  mapArray: typeof mapArray
  onCleanup: typeof onCleanup
  untrack: typeof untrack
  useContext: typeof useContext
  dynamic: typeof dynamic
  ActivationContext: Context<Activation | null>
  AppContext: Context<Accessor<AppState> | null>
  activation: typeof activation
  detach: typeof detach
  setHidden: typeof setHidden
  routeValue: typeof routeValue
  holderOf(state: AppState, index: number): { kept?: KeptUnit[] } | undefined
  Nest(props: Props & { bare?: boolean }): JSX.Element
}

const SHOWN = "\0shown"

/** A place that renders a page level while keep-alive is on: each kept unit, then the current entry, keyed by the keep-alive key. */
export function createKeptOutlet({
  createComponent,
  createEffect,
  createMemo,
  mapArray,
  onCleanup,
  untrack,
  useContext,
  dynamic,
  ActivationContext,
  AppContext,
  activation,
  detach,
  setHidden,
  routeValue,
  holderOf,
  Nest,
}: KeepAliveBase): (props: Props) => JSX.Element {
  const keptStates = new WeakMap<KeptUnit, AppState>()
  const Div = dynamic(() => "div", { static: true }) as Component<Record<string, unknown>>

  /** The app state a kept unit renders with while hidden: the route, payload and tree it was last shown with. */
  function keptState(state: AppState, unit: KeptUnit): AppState {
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
          route: routeValue({ route: unit.route, payload: unit.payload, tree: unit.tree, app: state.app }),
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

  /** One keep-alive page, `display:contents` while shown and `hidden` while kept, with the same instance in both. */
  function KeptPage(props: Props, key: string): JSX.Element {
    const unit = createMemo(() => holderOf(props.state(), props.index)?.kept?.find((item) => item.key === key))
    const state = createMemo(() => {
      const current = unit()
      return current ? keptState(untrack(props.state), current) : props.state()
    })
    const own = activation(useContext(ActivationContext) ?? undefined, untrack(unit) !== undefined)
    createEffect(
      () => unit() !== undefined,
      (hidden) => setHidden(own, hidden),
    )
    onCleanup(() => detach(own))
    return createComponent(ActivationContext, {
      value: own,
      get children() {
        return createComponent(AppContext, {
          value: state,
          get children() {
            return createComponent(Div, {
              "data-hamur-keepalive": key,
              get hidden() {
                return unit() ? true : undefined
              },
              get style() {
                return unit() ? undefined : "display:contents"
              },
              get children() {
                return createComponent(Nest, {
                  state,
                  get index() {
                    return unit() ? 0 : props.index
                  },
                  bare: true,
                })
              },
            })
          },
        })
      },
    })
  }

  return (props) => {
    const keys = createMemo(() => {
      const state = props.state()
      const list = (holderOf(state, props.index)?.kept ?? []).map((unit) => unit.key)
      const entry = state.components[props.index]
      if (entry) list.push(entry.keepalive ?? SHOWN)
      return list
    })
    return createMemo(
      mapArray(keys, (key) =>
        key === SHOWN
          ? createComponent(Nest, {
              state: props.state,
              get index() {
                return props.index
              },
              bare: true,
            })
          : KeptPage(props, key),
      ),
    ) as unknown as JSX.Element
  }
}
