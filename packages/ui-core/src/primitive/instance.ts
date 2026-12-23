import type { ReactiveCell } from '../controllable-state'
import type { ControlledInit, ControlledKey } from './controlled'
import { isKeyed } from './define'
import { devError } from './dev'
import { realm } from './env'
import { createGraph, observed } from './graph'
import { Part } from './part'
import type { IdRegistry, PartOwner } from './part'
import { changeKey, defaultKey } from './options'
import type { ChangeSource, OptionDescriptor } from './options'
import type { Reactivity, Tracker } from './reactive'
import { field } from './store'
import type { Field, Kit, Store } from './store'
import type {
  AnyInstance,
  ChangeInit,
  Instance,
  PartHandle,
  Primitive,
  PrimitiveHost,
} from './types'

export interface InstanceInit<P extends Primitive> {
  readonly host: PrimitiveHost
  readonly options?: Parameters<Instance<P>['update']>[0] | undefined
  /** The instance this one is made inside: destroying it destroys this one, at once. */
  readonly scope?: AnyInstance | undefined
}

// A nested instance shares its scope's graph, so one update notifies each part once.
const graphs = new WeakMap<AnyInstance, Reactivity>()

type Fn = (...args: any[]) => any

const TRACKER: unique symbol = Symbol()
const CORE: unique symbol = Symbol()

/** What a view's getters read from their instance. */
interface Core {
  readonly read: Kit['read']
  readonly optionFields: Record<string, Field>
  /** The state keys with a store: a controlled key's, a keyed key's. */
  readonly stores: Record<string, Pick<Store, 'view'>>
  /** The plain state keys. */
  readonly fields: Record<string, Field>
}
interface View {
  readonly [TRACKER]: Tracker | undefined
  readonly [CORE]: Core
}
type Getter = (core: Core, tracker: Tracker | undefined) => unknown

/** A getter on a view prototype, reading the view's instance and tracker. */
const getter = (proto: object, key: string, get: Getter, enumerable = true) =>
  Object.defineProperty(proto, key, {
    enumerable,
    get(this: View) {
      return get(this[CORE], this[TRACKER])
    },
  })

const createView = (proto: object, core: Core, tracker?: Tracker) => {
  const view = Object.create(proto)
  view[CORE] = core
  view[TRACKER] = tracker
  return view
}

// The view prototypes are made once per primitive, not per instance (BN-581): their getters read
// the instance from the view. The state's, once per set of keys `state()` returns. The getters are
// made here, outside `createInstance`, so their scope holds no instance.
const protos = new WeakMap<Primitive, Record<string, object>>()
function protoOf(primitive: Primitive, id: string, core?: Core) {
  let of = protos.get(primitive)
  if (!of) protos.set(primitive, (of = {}))
  let proto = of[id]
  if (!proto) {
    proto = of[id] = {}
    if (core) {
      for (const key in core.stores) getter(proto, key, (c, tracker) => c.stores[key].view(tracker))
      for (const key in core.fields)
        getter(proto, key, (c, tracker) => c.read(c.fields[key], tracker))
    } else {
      const descriptors = primitive.options as Record<string, OptionDescriptor>
      for (const key in descriptors) {
        const descriptor = descriptors[key]
        getter(proto, key, (c, tracker) => {
          const value = c.read(c.optionFields[key], tracker)
          return descriptor.controlled || value !== undefined ? value : descriptor.default
        })
        if (descriptor.controlled) {
          const fallback = defaultKey(key)
          // Not enumerable, for `asleep` and `state` to see a `defaultOpen` (rule 12).
          getter(proto, fallback, (c, tracker) => c.read(c.optionFields[fallback], tracker), false)
        }
      }
    }
  }
  return proto
}

const fieldOf = <K, T>(map: Map<K, Field<T>>, key: K, initial: () => T) => {
  let f = map.get(key)
  if (!f) map.set(key, (f = field(initial())))
  return f
}
const fieldDrop = <K, T>(map: Map<K, Field<T>>, key: K) => {
  const f = map.get(key)
  if (f && !(f.cell && observed(f.cell))) map.delete(key)
}

/** The api of an awake instance in the browser, else `null`: a closed popup stays asleep. */
export const awakeApi = (instance: AnyInstance) =>
  instance.awake && instance.host.env === 'browser' ? (instance.api as Record<string, any>) : null

/** Builds an instance of a primitive (rule 8). Renderers call it once per root. */
export function createInstance<P extends Primitive>(
  primitive: P,
  init: InstanceInit<P>,
): Instance<P> {
  const { host, scope } = init
  const { name, definition } = primitive
  const { asleep, uses = [] } = definition
  const descriptors = primitive.options as Record<string, OptionDescriptor>
  const cleanups: (() => void)[] = []
  const wakeList: (() => void)[] = []
  let destroyed = false
  let hydrated = false
  let awake = !asleep
  let kept = false
  let committed = false
  const commits: (() => void)[] = []
  let woke: ReactiveCell<boolean> | undefined

  const reactivity: Reactivity = (scope && graphs.get(scope)) || createGraph()
  const { batch } = reactivity

  // A field's cell is made by its first tracked read: an untracked read is its plain value.
  const fieldRead = <T>(f: Field<T>, tracker: Tracker | undefined): T =>
    awake && tracker ? tracker.read((f.cell ??= reactivity.cell(f.value))) : f.value
  // Counts the writes, so a value derived from an untracked read is reused while it is current.
  let version = 0
  const fieldWrite = <T>(f: Field<T>, value: T) => {
    if (!Object.is(f.value, value)) {
      version += 1
      f.value = value
      f.cell?.set(value)
    }
  }
  const kit: Kit = { read: fieldRead, write: fieldWrite, of: fieldOf, drop: fieldDrop }

  // Options: a field per descriptor key (and `defaultX`); the `onXChange` callbacks are kept
  // plainly. A callback option is a field too, so a part that reads one (`getPageHref`) is
  // evaluated again when it changes.
  const optionFields: Record<string, Field> = {}
  const callbacks: Record<string, Fn | undefined> = {}
  const joined: Record<string, { list: readonly Fn[]; fn: Fn } | undefined> = {}
  // A renderer may give a callback option the handlers of several listeners (Vue's `mergeProps`).
  const callbackOf = (key: string, value: unknown) => {
    if (!Array.isArray(value)) return value
    const last = joined[key]
    if (last && last.list.length === value.length && last.list.every((fn, i) => fn === value[i])) {
      return last.fn
    }
    const fn: Fn = (...args) => {
      let result: unknown
      for (const handler of value) result = handler?.(...args)
      return result
    }
    joined[key] = { list: value, fn }
    return fn
  }
  const writeOptions = (options: Record<string, any>) => {
    for (const key in descriptors) {
      const value =
        descriptors[key].kind === 'callback' ? callbackOf(key, options[key]) : options[key]
      fieldWrite((optionFields[key] ??= field(undefined)), value)
      if (descriptors[key].controlled) {
        const fallback = defaultKey(key)
        fieldWrite((optionFields[fallback] ??= field(undefined)), options[fallback])
        callbacks[changeKey(key)] = options[changeKey(key)]
      }
    }
  }
  writeOptions(init.options ?? {})

  // Controlled keys: each descriptor built with `controlled: true` carries its code.
  const controls: Record<string, ControlledKey | undefined> = {}
  const stores: Record<string, Store> = {}
  const fields: Record<string, Field> = {}
  const core: Core = { read: fieldRead, optionFields, stores, fields }
  const optionsProto = protoOf(primitive, '')
  const optionsView = createView(optionsProto, core)
  for (const key in descriptors) {
    const descriptor = descriptors[key] as OptionDescriptor & {
      '~controlled'?: (init: ControlledInit) => ControlledKey
    }
    const control = descriptor['~controlled']?.({
      name,
      key,
      descriptor,
      prop: optionFields[key],
      fallback: optionFields[defaultKey(key)],
      core,
      reactivity,
      own,
      wrote: () => (version += 1),
      awake: () => awake,
      destroyed: () => destroyed,
    })
    controls[key] = control
    // Read through the state's getters like a store; `set` and `change` go to `controls`.
    if (control) core.stores[key] = control
  }

  if (asleep) {
    awake = !asleep(optionsView)
  }

  // The other state keys, from `state(options)`: a plain field, or a keyed key's own store.
  const initial: Record<string, any> = {}
  for (const from of [...uses, definition]) {
    Object.assign(initial, from.state?.(optionsView))
  }
  for (const key in initial) {
    const value = initial[key]
    if (isKeyed(value)) {
      stores[key] = (value as typeof value & { '~store': (initial: unknown, kit: Kit) => Store })[
        '~store'
      ](value.initial, kit)
    } else {
      fields[key] = field(value)
    }
  }

  const stateProto = protoOf(primitive, `${Object.keys(stores)}#${Object.keys(fields)}`, core)
  const stateView = createView(stateProto, core)

  function own(cleanup: () => void) {
    if (destroyed) cleanup()
    else cleanups.push(cleanup)
  }

  const set = (key: string, value: unknown) =>
    batch(() => {
      if (controls[key]) {
        controls[key].set(value)
      } else if (fields[key]) {
        fieldWrite(fields[key], value)
      } else if (stores[key]) {
        stores[key].write(value)
      } else if (process.env.NODE_ENV !== 'production') {
        devError(name, `"${key}" is not a key of its \`state\`.`)
      }
    })

  const apis: Partial<Record<ChangeSource, object>> = {}
  const buildApi = (source: ChangeSource) => {
    const context = {
      state: stateView,
      options: optionsView,
      host,
      source,
      change: (key: string, value: unknown, change: ChangeInit<string, unknown>) =>
        batch(() => {
          const details = controls[key]!.change(
            value,
            change,
            // An agent's press reaches the hidden input through the user api (`realm.source`).
            realm.source || source,
            callbacks[changeKey(key)],
          )
          if (details && kept) {
            for (const watcher of realm.watchers) watcher.changed?.(instance, key, value, details)
          }
          return !!details
        }),
      set,
      own,
      timeout(fn: () => void, ms: number) {
        const cancel = () => {
          clearTimeout(id)
          const index = cleanups.indexOf(cancel)
          if (index > -1) cleanups.splice(index, 1)
        }
        const id = setTimeout(() => {
          cancel()
          fn()
        }, ms)
        own(cancel)
        return cancel
      },
      instance,
      onCommit(fn: () => void) {
        commits.push(fn)
        const remove = () => {
          const index = commits.indexOf(fn)
          if (index > -1) commits.splice(index, 1)
        }
        own(remove)
        return remove
      },
    } as never
    // The controlled keys' change, for the agent bridge's `set<Key>` actions (rule 15).
    const api: Record<string, unknown> = { '~change': (context as { change: unknown }).change }
    for (const from of [...uses, definition]) {
      const members = from.api?.(context) as Record<string, unknown> | undefined
      for (const key in members) {
        if (process.env.NODE_ENV !== 'production' && key in api && from !== definition) {
          devError(name, `two behaviors declare the api member "${key}".`)
        }
        const member = members[key]
        api[key] =
          typeof member === 'function'
            ? (...args: unknown[]) => batch(() => member(...args))
            : member
      }
    }
    return api
  }
  const getApi = (source: ChangeSource) => {
    wake()
    return (apis[source] ??= buildApi(source))
  }

  // Waking builds the runtime, and a part that read while asleep read `woke`, which then changes.
  const wake = () => {
    if (!awake && !destroyed) {
      awake = true
      batch(() => {
        woke?.set(true)
        if (host.env === 'browser') getApi('user')
        for (const fn of wakeList.splice(0)) fn()
      })
    }
  }
  const whenAwake = (fn: () => void) => {
    if (awake) {
      fn()
      return () => {}
    }
    wakeList.push(fn)
    return () => {
      const index = wakeList.indexOf(fn)
      if (index > -1) wakeList.splice(index, 1)
    }
  }
  // An asleep instance's reader runs once on the initial values and joins the wake list (rule 12).
  const watch = (fn: (tracker: Tracker | undefined) => void) => {
    if (awake) return reactivity.watch(fn)
    fn(undefined)
    let stop: (() => void) | undefined
    const cancel = whenAwake(() => {
      stop = reactivity.watch(fn)
    })
    return () => {
      cancel()
      stop?.()
    }
  }

  const parts: Record<string, Map<unknown, Field<PartHandle<any>>>> = {}
  const singles: Record<string, PartHandle<any>> = {}
  // Keys a bound part holds. A key made per mount (an item's `useId`) is forgotten once released,
  // or every open of a popup would keep its items' parts and cells.
  let holds: Map<unknown, number> | undefined
  const forget = (key: unknown) => {
    if (destroyed || holds?.has(key)) return
    for (const slot in parts) parts[slot].delete(key)
    for (const k in stores) stores[k].forget?.(key)
    partOwner.ids?.forget(key)
  }
  const partOwner: PartOwner = {
    name,
    ids: (primitive as { '~ids'?: (kit: Kit, instance: () => AnyInstance) => IdRegistry })[
      '~ids'
    ]?.(kit, () => instance),
    view: (tracker) => instance.view(tracker),
    watch,
    batch,
    counter() {
      const f = field(0)
      return {
        read: (tracker) => fieldRead(f, tracker),
        bump: () => batch(() => fieldWrite(f, f.value + 1)),
      }
    },
    retain(key) {
      const held = (holds ??= new Map())
      held.set(key, (held.get(key) ?? 0) + 1)
      let holding = true
      return () => {
        if (!holding) return
        holding = false
        const left = held.get(key)! - 1
        if (left) {
          held.set(key, left)
        } else {
          held.delete(key)
          // Not at once: a renderer that unbinds and binds again in one task (StrictMode) keeps it.
          queueMicrotask(() => forget(key))
        }
      }
    },
    touch(handle) {
      const map = (parts[handle.slot.name] ??= new Map())
      if (!map.has(handle.key)) map.set(handle.key, field(handle))
    },
  }

  const instance: AnyInstance = {
    primitive,
    host,
    state: stateView,
    options: optionsView,
    get api() {
      return getApi('user')
    },
    as: getApi,
    keep() {
      if (host.env === 'browser' && !kept) {
        // A renderer whose effects end and start again on the same state (React's StrictMode,
        // `<Activity>`) keeps the instance it destroyed: the api is built again on its next use.
        if (destroyed) {
          destroyed = false
          delete apis.user
          delete apis.agent
        }
        kept = true
        realm.kept.add(instance)
        for (const watcher of realm.watchers) watcher.kept?.(instance)
      }
    },
    get awake() {
      return awake
    },
    wake,
    whenAwake,
    get destroyed() {
      return destroyed
    },
    get version() {
      return version
    },
    view(tracker) {
      if (!tracker) return { state: stateView, options: optionsView }
      if (!awake) tracker.read((woke ??= reactivity.cell(false)))
      return {
        state: createView(stateProto, core, tracker),
        options: createView(optionsProto, core, tracker),
      }
    },
    update(options) {
      batch(() => writeOptions(options))
      if (!awake && !asleep!(optionsView)) wake()
    },
    part(slot, props) {
      const key = props?.key
      // A part without a key is never forgotten: it is kept plainly, not in a map of fields.
      if (key === undefined) {
        return (singles[slot] ??= new Part(partOwner, primitive.slots[slot], undefined))
      }
      return fieldOf(
        (parts[slot] ??= new Map()),
        key,
        () => new Part(partOwner, primitive.slots[slot], key),
      ).value
    },
    watch,
    batch,
    settle: () => reactivity.settle(),
    own,
    hydrated() {
      if (!hydrated && definition.client) {
        hydrated = true
        const values = definition.client(stateView, host) as Record<string, unknown>
        batch(() => {
          for (const key in values) {
            if (controls[key]) controls[key].set(values[key])
            else set(key, values[key])
          }
        })
      }
    },
    commit() {
      if (host.env !== 'browser' || destroyed) return
      committed = true
      if (awake && commits.length) {
        batch(() => {
          for (const fn of commits.slice()) fn()
        })
      }
    },
    get committed() {
      return committed
    },
    destroy() {
      if (!destroyed) {
        destroyed = true
        if (kept) {
          kept = false
          realm.kept.delete(instance)
          for (const watcher of realm.watchers) watcher.destroyed?.(instance)
        }
        const pending = cleanups.splice(0)
        while (pending.length) pending.pop()!()
      }
    },
  }
  graphs.set(instance, reactivity)
  scope?.own(instance.destroy)
  return instance as Instance<P>
}
