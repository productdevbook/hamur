import { getOwner, onCleanup, untrack } from "solid-js"
import type { Component, Owner } from "solid-js"
import { remountRoot } from "./client.ts"

/** One rendered instance of a wrapped component: the reads of the signals and stores its own body created, in order. */
interface Instance {
  key: string
  module: string
  owner: Owner | null
  /** The wrapped instance whose body was running when this one was created: its parent, when Solid renders it in place. */
  parent: Instance | undefined
  pass: number
  reads: Array<() => unknown>
  restore: unknown[] | undefined
  broken: boolean
}

interface Slot {
  impl: Component<any>
  wrapper: Component<any>
}

export interface HotModule {
  readonly id: string
  signature: string
  version: string
  /** The namespaces of the modules it imports: a new one means that module ran again. */
  dependencies: readonly unknown[]
  next?: { signature: string; version: string; dependencies: readonly unknown[] }
  slots: Map<string, Slot>
  component<P extends object>(name: string, impl: Component<P>): Component<P>
  commit(): void
}

const stack: Instance[] = []
/** Live instances per key, in creation order. */
const live = new Map<string, Instance[]>()
/** Keys that lost an instance while others stayed: their positions no longer say which is which. */
const shuffled = new Set<string>()
const restoring: Instance[] = []
let snapshot: Map<string, unknown[]> | undefined
const queued = new Set<HotModule>()
let pass = 0
let passOpen = false
const created = new Map<string, number>()

/** Instances created in one synchronous job share a pass: one render, in render order. */
function currentPass(): number {
  if (!passOpen) {
    passOpen = true
    pass++
    created.clear()
    queueMicrotask(() => void (passOpen = false))
  }
  return pass
}

const nullish = (value: unknown) => value === undefined || value === null

function owned(): Instance | undefined {
  const instance = stack[stack.length - 1]
  return instance && instance.owner === getOwner() ? instance : undefined
}

/** The value a shimmed `createSignal`/`createStore` starts from: the previous render's value at this position, or `initial`. */
export function restored<T>(initial: T): T {
  const instance = owned()
  if (!instance?.restore || instance.broken) return initial
  const index = instance.reads.length
  if (index >= instance.restore.length) return initial
  const previous = instance.restore[index]
  if (!nullish(previous) && !nullish(initial) && typeof previous !== typeof initial) {
    instance.broken = true
    return initial
  }
  return previous as T
}

/** Records how to read a signal or store the current instance's own body just created. */
export function track(read: () => unknown): void {
  owned()?.reads.push(read)
}

function open(key: string, module: string): Instance {
  const at = currentPass()
  const index = created.get(key) ?? 0
  created.set(key, index + 1)
  const restore = snapshot?.get(`${key}:${index}`)
  const instance: Instance = {
    key,
    module,
    owner: getOwner(),
    parent: stack[stack.length - 1],
    pass: at,
    reads: [],
    restore,
    broken: false,
  }
  if (restore) restoring.push(instance)
  let instances = live.get(key)
  if (!instances) live.set(key, (instances = []))
  instances.push(instance)
  onCleanup(() => {
    const list = live.get(key)
    const position = list?.indexOf(instance) ?? -1
    if (position === -1) return
    list!.splice(position, 1)
    if (list!.length === 0) shuffled.delete(key)
    else shuffled.add(key)
  })
  return instance
}

/**
 * Values to carry over, by `<key>:<position>`. Position only identifies an instance among siblings rendered in one
 * pass under one parent instance; a key whose instances are not (rows of a `<For>`, an instance added or removed since,
 * siblings whose parent is unknown because Solid rendered them after the parent's body returned) starts fresh, since
 * a wrong value is worse than a lost one.
 */
function capture(skip: (instance: Instance) => boolean): Map<string, unknown[]> {
  const values = new Map<string, unknown[]>()
  for (const [key, instances] of live) {
    const first = instances[0]
    if (
      !first ||
      shuffled.has(key) ||
      instances.some(
        (instance) =>
          instance.pass !== first.pass ||
          instance.parent !== first.parent ||
          (instances.length > 1 && !instance.parent),
      )
    )
      continue
    instances.forEach((instance, position) => {
      if (!skip(instance))
        values.set(
          `${key}:${position}`,
          instance.reads.map((read) => untrack(read)),
        )
    })
  }
  return values
}

function remount(values: Map<string, unknown[]>): void {
  snapshot = values
  restoring.length = 0
  passOpen = false
  try {
    remountRoot()
  } finally {
    snapshot = undefined
  }
}

function flush(): void {
  const reset = new Set<string>()
  for (const module of queued) {
    const { signature, version, dependencies } = module.next!
    const dependencyChanged =
      version === module.version && dependencies.some((namespace, index) => namespace !== module.dependencies[index])
    module.next = undefined
    if (signature !== module.signature || dependencyChanged) reset.add(module.id)
    module.signature = signature
    module.version = version
    module.dependencies = dependencies
  }
  queued.clear()
  try {
    remount(capture((instance) => reset.has(instance.module)))
    const mismatched = new Set(
      restoring
        .filter((instance) => instance.reads.length !== instance.restore!.length)
        .map((instance) => instance.key),
    )
    if (mismatched.size > 0) remount(capture((instance) => mismatched.has(instance.key)))
  } catch (error) {
    console.error(error)
    location.reload()
  }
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
    slots: new Map(),
    component(name, impl) {
      let slot = module.slots.get(name)
      if (slot) {
        slot.impl = impl
      } else {
        const key = `${id}#${name}`
        const fresh: Slot = {
          impl,
          wrapper: (props) =>
            untrack(() => {
              stack.push(open(key, id))
              try {
                return fresh.impl(props)
              } finally {
                stack.pop()
              }
            }),
        }
        module.slots.set(name, (slot = fresh))
      }
      return slot.wrapper
    },
    commit() {
      if (!module.next || queued.has(module)) return
      if (queued.size === 0) queueMicrotask(flush)
      queued.add(module)
    },
  }
  return module
}
