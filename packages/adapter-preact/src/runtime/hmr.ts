import { h } from "preact"
import type { ComponentType, FunctionComponent } from "preact"
import { useEffect, useErrorBoundary, useState } from "preact/hooks"

interface Slot {
  impl: ComponentType<any>
  listeners: Set<() => void>
  wrapper: FunctionComponent<any>
  guard: FunctionComponent<any>
  inner: FunctionComponent<any>
}

export interface HotModule {
  readonly id: string
  signature: string
  version: string
  /** The key of every guard: bumped to remount the module's components. */
  generation: number
  /** Set from a swap until the renders it caused are done: a render error below the wrapper then remounts, then reloads. */
  swapped: boolean
  retried: boolean
  /** The namespaces of the modules it imports: a new one means that module ran again. */
  dependencies: readonly unknown[]
  next?: { signature: string; version: string; dependencies: readonly unknown[] }
  slots: Map<string, Slot>
  component<P>(name: string, impl: ComponentType<P>): ComponentType<P>
  commit(): void
}

const queued = new Set<HotModule>()

const isThenable = (value: unknown) => typeof (value as PromiseLike<unknown> | null)?.then === "function"

function notify(module: HotModule): void {
  for (const slot of module.slots.values()) for (const listener of slot.listeners) listener()
}

function flush(): void {
  const modules = [...queued]
  queued.clear()
  for (const module of modules) {
    const { signature, version, dependencies } = module.next!
    const dependencyChanged =
      version === module.version && dependencies.some((namespace, index) => namespace !== module.dependencies[index])
    module.next = undefined
    const reason =
      signature !== module.signature ? "hook signature changed" : dependencyChanged ? "a dependency changed" : undefined
    module.signature = signature
    module.version = version
    module.dependencies = dependencies
    if (reason) {
      module.generation++
      console.info(`[hamur] hot: ${module.id} remounted (${reason})`)
    }
    module.swapped = true
    module.retried = false
    notify(module)
  }
  setTimeout(() => {
    for (const module of modules) module.swapped = false
  })
}

/** After a swap, a render error below the module's components remounts them once, then reloads. */
function recover(module: HotModule, error: unknown): void {
  if (!module.swapped || isThenable(error)) throw error
  if (module.retried) {
    location.reload()
    throw error
  }
  console.error(error)
  module.retried = true
  module.generation++
  queueMicrotask(() => notify(module))
}

function createSlot(module: HotModule, impl: ComponentType<any>): Slot {
  const slot: Slot = {
    impl,
    listeners: new Set(),
    wrapper(props) {
      const [, setVersion] = useState(0)
      useEffect(() => {
        const listener = () => setVersion((version) => version + 1)
        slot.listeners.add(listener)
        return () => void slot.listeners.delete(listener)
      }, [])
      return h(slot.guard, { ...props, key: module.generation })
    },
    guard(props) {
      const [error] = useErrorBoundary((caught) => recover(module, caught))
      return error ? null : h(slot.inner, props)
    },
    inner(this: unknown, props, context) {
      const impl = slot.impl as ComponentType<any> & { prototype?: { render?: unknown; isReactComponent?: unknown } }
      if (impl.prototype?.render || impl.prototype?.isReactComponent) return h(impl, props)
      return (impl as FunctionComponent<any>).call(
        this,
        { ...(impl as { defaultProps?: object }).defaultProps, ...props },
        context,
      )
    },
  }
  return slot
}

/** One per module version, `previous` is what the module's last version returned. */
export function hotModule(
  previous: HotModule | undefined,
  id: string,
  signature: string,
  version: string,
  dependencies: readonly unknown[] = [],
): HotModule {
  if (previous) {
    previous.next = { signature, version, dependencies }
    return previous
  }
  const module: HotModule = {
    id,
    signature,
    version,
    dependencies,
    generation: 0,
    swapped: false,
    retried: false,
    slots: new Map(),
    component(name, impl) {
      let slot = module.slots.get(name)
      if (slot) slot.impl = impl
      else module.slots.set(name, (slot = createSlot(module, impl)))
      return slot.wrapper as ComponentType<any>
    },
    commit() {
      if (!module.next || queued.has(module)) return
      if (queued.size === 0) queueMicrotask(flush)
      queued.add(module)
    },
  }
  return module
}
