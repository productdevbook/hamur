import type {
  Component,
  InjectionKey,
  KeepAlive,
  PropType,
  ShallowRef,
  VNode,
  defineComponent,
  h,
  provide,
  shallowReactive,
  shallowRef,
  watchEffect,
} from "vue"
import type { KeptUnit, RenderEntry, RenderTree, RouteValue } from "hamur/adapter"
import type { Source, readsOf, routeValue } from "./context.ts"

/** What the outlet takes from the adapter's base: this module imports nothing at run time, so loading it splits no chunk of the base. */
export interface KeepAliveBase {
  KeepAlive: typeof KeepAlive
  defineComponent: typeof defineComponent
  h: typeof h
  provide: typeof provide
  shallowReactive: typeof shallowReactive
  shallowRef: typeof shallowRef
  watchEffect: typeof watchEffect
  RouteKey: InjectionKey<RouteValue>
  ReadsKey: InjectionKey<ShallowRef<Record<string, unknown> | undefined>>
  routeValue: typeof routeValue
  readsOf: typeof readsOf
}

export type KeptOutlet = (
  item: { kept?: KeptUnit[] },
  below: RenderEntry | undefined,
  child: VNode | undefined,
  source: () => Source,
) => VNode

const SHOWN = "\0shown"
const exact = (key: string) => new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`)

/** The outlet of `item` (an entry, or the tree's top level) in a `KeepAlive` that caches the current child under its keep-alive key and keeps the units of `item.kept`. */
export function createKeptOutlet({
  KeepAlive,
  defineComponent,
  h,
  provide,
  shallowReactive,
  shallowRef,
  watchEffect,
  RouteKey,
  ReadsKey,
  routeValue,
  readsOf,
}: KeepAliveBase): KeptOutlet {
  const pages = new WeakMap<() => Source, { tree: RenderTree; definitions: Map<string, Component> }>()

  /** One component per keep-alive key, named by it, so `KeepAlive`'s `include` drops exactly the units the core dropped; a hidden one keeps the route and reads it was shown with. */
  function keptPage(keptPages: Map<string, Component>, name: string): Component {
    let page = keptPages.get(name)
    if (!page) {
      page = defineComponent({
        name,
        props: {
          route: { type: Object as PropType<RouteValue>, required: true },
          reads: { type: Object as PropType<Record<string, unknown>>, default: undefined },
        },
        setup(props, { slots }) {
          const route = shallowReactive({ ...props.route })
          const reads = shallowRef(props.reads)
          watchEffect(() => void Object.assign(route, props.route))
          watchEffect(() => void (reads.value = props.reads))
          provide(RouteKey, route)
          provide(ReadsKey, reads)
          return () => slots.default?.()
        },
      })
      keptPages.set(name, page)
    }
    return page
  }

  return (item, below, child, source) => {
    const key = below?.keepalive
    const include = [...(item.kept ?? []).map((unit) => unit.key), ...(key === undefined ? [] : [key])].map(exact)
    const ctx = source()
    let root = pages.get(source)
    if (!root || root.tree !== ctx.tree) {
      const definitions = root?.definitions ?? new Map<string, Component>()
      prunePages(definitions, ctx.tree)
      pages.set(source, (root = { tree: ctx.tree, definitions }))
    }
    const view =
      child &&
      h(
        keptPage(root.definitions, key ?? SHOWN),
        { key, route: routeValue(ctx), reads: readsOf(ctx) },
        { default: () => child },
      )
    return h(KeepAlive, { include }, { default: () => view })
  }
}

export function prunePages(definitions: Map<string, Component>, tree: RenderTree): void {
  const live = new Set([SHOWN])
  const visit = (tree: RenderTree) => {
    for (const owner of [tree, ...tree.components]) {
      for (const unit of owner.kept ?? []) {
        live.add(unit.key)
        visit(unit.tree)
      }
    }
    for (const entry of tree.components) {
      if (entry.keepalive !== undefined) live.add(entry.keepalive)
      for (const slot of Object.values(entry.outlets ?? {})) visit(slot)
    }
  }
  visit(tree)
  for (const name of definitions.keys()) if (!live.has(name)) definitions.delete(name)
}
