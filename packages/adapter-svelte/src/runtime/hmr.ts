import { OVERLAY_HOOK, type OverlayHook } from "hamur/adapter/dev"
import { getContext, onDestroy, setContext, untrack } from "svelte"

/** What the runtime calls outside itself; the unit tests replace it, as there is no component context without a DOM. */
export const host = {
  getContext,
  setContext,
  onDestroy,
  untrack,
  reload: () => location.reload(),
}

export interface HotInstance {
  /** Value `i` of the instance this one replaces, when there is one and its type matches `init`; else `init`. */
  take<T>(i: number, init: T): T
  read(values: () => unknown[]): void
}

export interface HotModule {
  readonly id: string
  readonly signature: string
  readonly hash: string
  readonly deps: readonly object[]
  /** The default export of the module's first version: Svelte's `update` makes it render the newest function. */
  first?: Function
  enter(): HotInstance
  component(component: Function): void
}

interface Parent {
  key: string
  /** Next free index per module id, and the module ids that ever held two live instances under this parent. */
  used: Map<string, Set<number>>
  shared: Set<string>
}

interface Instance extends Parent {
  parent: Parent
  id: string
  read?: () => unknown[]
}

interface Span {
  saved: Map<Instance, unknown[]>
  byKey: Map<string, Instance>
  reset: Set<string>
  /** Module ids that ran again in this window: one that runs a second time is a later update, whose saved state is newer. */
  updated: Set<string>
}

const KEY = Symbol()
const top: Parent = { key: "", used: new Map(), shared: new Set() }
const live = new Set<Instance>()
const latest = new Map<string, HotModule>()
const modules = new WeakMap<Function, HotModule>()
let forwarding = true
let destroyed: Instance | undefined
let open: Span | undefined

/** True when this instance or an ancestor sits in a shared (parent, module) pair: matching it by position could pick a sibling's state. */
function excluded(instance: Instance): boolean {
  for (let node: Parent | Instance = instance; "parent" in node; node = node.parent)
    if (node.parent.shared.has(node.id)) return true
  return false
}

function openWindow(): Span {
  const span: Span = { saved: new Map(), byKey: new Map(), reset: new Set(), updated: new Set() }
  for (const instance of live) {
    if (!instance.read) continue
    try {
      span.saved.set(instance, host.untrack(instance.read))
    } catch {
      continue
    }
    if (!excluded(instance)) span.byKey.set(instance.key, instance)
  }
  open = span
  // The overlay hook's `error` listener runs first and stops the event, so its `failed` flag is what sees an error.
  const hook = (globalThis as Record<string, unknown>)[OVERLAY_HOOK] as OverlayHook | undefined
  const failed = hook?.failed
  setTimeout(() => {
    if (open === span) open = undefined
    if (hook?.failed && !failed) host.reload()
  }, 0)
  return span
}

/** The first version of a hot-updated component, or `component` itself when it is unknown. */
export function stable(component: unknown): unknown {
  return (forwarding && typeof component === "function" && modules.get(component)?.first) || component
}

;(globalThis as Record<symbol, unknown>)[Symbol.for("hamur.svelte.hot")] = stable

function enter(module: HotModule): HotInstance {
  const { id } = module
  if (latest.get(id) !== module && forwarding) {
    forwarding = false
    console.warn(`[hamur] hot: ${id} rendered an older version; reloading`)
    host.reload()
  }
  const parent = host.getContext<Parent | undefined>(KEY) ?? top
  let used = parent.used.get(id)
  if (!used) parent.used.set(id, (used = new Set()))
  let n = 0
  while (used.has(n)) n++
  used.add(n)
  if (used.size > 1) parent.shared.add(id)
  const instance: Instance = { key: `${parent.key}/${id}#${n}`, parent, id, used: new Map(), shared: new Set() }
  let values: unknown[] | undefined
  if (open && !open.reset.has(id)) {
    const from = destroyed?.id === id && open.saved.has(destroyed) ? destroyed : open.byKey.get(instance.key)
    if (from) {
      values = open.saved.get(from)
      open.saved.delete(from)
      open.byKey.delete(from.key)
    }
  }
  destroyed = undefined
  host.setContext(KEY, instance)
  live.add(instance)
  const slots = used
  host.onDestroy(() => {
    live.delete(instance)
    slots.delete(n)
    destroyed = instance
  })
  return {
    take(i, init) {
      if (!values || i >= values.length) return init
      const value = values[i]
      return (value == null || init == null || typeof value === typeof init ? value : init) as typeof init
    },
    read(read) {
      instance.read = read
    },
  }
}

/** One per module version, `previous` is what the module's last version returned. */
export function hotModule(
  previous: HotModule | undefined,
  id: string,
  signature: string,
  hash: string,
  deps: readonly object[],
): HotModule {
  const module: HotModule = {
    id,
    signature,
    hash,
    deps,
    first: previous?.first,
    enter: () => enter(module),
    component(component) {
      module.first ??= component
      modules.set(component, module)
    },
  }
  latest.set(id, module)
  if (previous) {
    const span = open && !open.updated.has(id) ? open : openWindow()
    span.updated.add(id)
    const reason =
      signature !== previous.signature
        ? "signature changed"
        : hash === previous.hash && deps.some((dep, index) => dep !== previous.deps[index])
          ? "a dependency changed"
          : undefined
    if (reason && !span.reset.has(id)) {
      span.reset.add(id)
      console.info(`[hamur] hot: ${id} state reset (${reason})`)
    }
  }
  return module
}
