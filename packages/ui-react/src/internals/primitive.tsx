'use client'
/**
 * The generic React renderer (02 · Generic renderers, React): renders any primitive's slots as
 * parts. It imports core, dom, React and `@hamur/ui-utils` only, never a component.
 *
 * - A part evaluates its slot in render, once per update, through a tracker that records the
 *   cells it read and their values. Its `useSyncExternalStore` snapshot is a version that the
 *   instance's `watch` over those cells raises when one of them holds another value, so a part
 *   renders again only for what its last evaluation read, and `live` attributes, written by
 *   `bindPart`, never render it.
 * - A root writes the options it renders into its instance during its render, so the parts
 *   rendered in the same pass read them; what that write notifies is delivered from the root's
 *   layout effect, never during a render.
 * - The instance is made once per root and kept from a layout effect, whose cleanup destroys it.
 *   StrictMode's second effects and `<Activity>` start the effect again on the same state, and
 *   `keep()` brings the destroyed instance back (01 · The primitive, rule 8, As built).
 * - Ids are the root's `useId`, slot and key, registered in render. Until the root mounts, a
 *   reference to a part not registered yet names that derived id (`host.id`), so the server's HTML
 *   and the hydrating render carry every reference; the parts that used one are evaluated again
 *   after the mount.
 * - The user's handler for a slot's event type is a React prop and gets React's event; the slot's
 *   handlers run after it on the native event, through `bindPart`'s `dispatch` (rule 9).
 */
import * as React from 'react'
import { createInstance, optionKeys, samePart } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Instance,
  OptionsOf,
  PartHandle,
  PartResult,
  Primitive,
  PrimitiveHost,
  PrimitiveOptions,
  SlotName,
  SlotPropsOf,
  SlotRecord,
  SlotStateOf,
  Tracker,
} from '@hamur/ui-core/primitive/index'
import type { ReactiveCell } from '@hamur/ui-core/controllable-state'
import { handlerOf, makeEventPreventable, mergeProps, parseStyleObject } from '@hamur/ui-core/props'
import {
  DEFER_PART,
  DISABLED_PRESS_TYPES,
  bindPart,
  capabilitySlots,
  isDefaultValue,
  isHeld,
  joinIds,
  slotEventTypes as typesOf,
  targetsOf,
} from '@hamur/ui-dom/primitive/index'
import type { Unbind } from '@hamur/ui-dom/primitive/index'
import { withEventsAfterParts } from '@hamur/ui-dom/keys-after-rows'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'

type Props = Record<string, unknown>
type AnyRef = React.Ref<unknown> | undefined

/** A subscriber whose notification a render holds back: a part, or a root's `useSelect`. */
interface Held {
  version: number
  rendered: number
  notify: (() => void) | undefined
}

/** What a root shares with its parts: the id base and the notifications its render held back. */
interface Root {
  readonly id: string
  /** Above 0 while the root writes its options or a part evaluates, during a render. */
  rendering: number
  round: number
  readonly held: Set<Held>
  /** Set by the root's mount: until then a reference to an unregistered part derives its id. */
  mounted: boolean
  evaluating: Bridge | undefined
  /** The parts that named a derived id before the mount, evaluated again after it. */
  readonly derived: Set<Bridge>
}

/** What a part's last evaluation saw. */
interface Seen {
  readonly version: number
  readonly values: unknown[]
  readonly result: PartResult<any>
  /** The cells read, each followed by the value it held. */
  readonly reads: unknown[]
  readonly subscribe: (notify: () => void) => () => void
}

interface Bridge {
  readonly instance: AnyInstance
  readonly slot: SlotRecord
  readonly key: unknown
  readonly handle: PartHandle<any>
  readonly root: Root
  version: number
  /** The version the part last rendered: a held notification skips a part rendered since. */
  rendered: number
  seen: Seen | undefined
  notify: (() => void) | undefined
  props: Props
  /** The props `bindPart` reads: the slot's props and one handler per bound event type. */
  bound: Props
  unbind: Unbind | undefined
  /** By event type: the native event the user's React handler runs before, or `true` when a
   * React handler that runs first skipped ours (React delivers after the element's listeners). */
  readonly pending: Record<string, Event | true | undefined>
  readonly getSnapshot: () => number
}

type Preventable = { preventBaseUIHandler(): void; baseUIHandlerPrevented?: boolean }

const roots = new WeakMap<AnyInstance, Root>()

// DOM attribute names React spells otherwise, and the boolean attributes it wants as `true`.
let names: Record<string, string> | undefined
// Made on first use: a module-level call would stay in a bundle with no part (a provider's).
const reactNames = () =>
  (names ??= {
    for: 'htmlFor',
    'shape-rendering': 'shapeRendering',
    ...Object.fromEntries(
      'tabIndex readOnly autoComplete autoFocus contentEditable inputMode enterKeyHint maxLength minLength spellCheck autoCorrect autoCapitalize dateTime fetchPriority srcSet colSpan rowSpan'
        .split(' ')
        .map((name) => [name.toLowerCase(), name]),
    ),
  })
const BOOLEAN = new Set('hidden disabled readOnly required checked inert open multiple'.split(' '))
const NOOP = () => {}
const EMPTY_HOLDER = {
  node: null,
  bound: undefined,
  id: undefined,
  registered: undefined,
  refs: [],
  next: undefined,
  cleanups: [],
  ref: undefined,
}
// React delivers these before our listener: the over and out pairs, and the img's load and error.
const REACT_FIRST = new Set('mouseenter mouseleave pointerenter pointerleave load error'.split(' '))

const read = (cell: ReactiveCell<unknown>, tracker: Tracker | undefined) =>
  tracker ? tracker.read(cell) : cell.get()

const idOf = (root: Root, slot: string, key: unknown) =>
  `${root.id}-${slot}${key === undefined ? '' : `-${String(key)}`}`

function createHost(root: Root): PrimitiveHost {
  return {
    env: typeof window === 'undefined' ? 'server' : 'browser',
    id(slot, key) {
      if (root.mounted) {
        return undefined
      }
      if (root.evaluating) {
        root.derived.add(root.evaluating)
      }
      return idOf(root, slot, key)
    },
  }
}

function makeInstance<P extends Primitive>(
  primitive: P,
  id: string,
  mounted: boolean,
  options: OptionsOf<PrimitiveOptions<P>>,
): Instance<P> {
  const root: Root = {
    id,
    rendering: 0,
    round: 0,
    held: new Set(),
    mounted,
    evaluating: undefined,
    derived: new Set(),
  }
  const made = createInstance(primitive, { host: createHost(root), options })
  roots.set(made, root)
  return made
}

const targetsOfMemo = memo(targetsOf)
const capabilitySlotsOf = memo(capabilitySlots)
const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)

/**
 * Makes a root's instance (rule 8) and writes the options it renders; a stable object, so a context
 * of it never renders consumers. A slotless root skips `useId`, which renumbers its subtree's ids.
 */
export function usePrimitive<P extends Primitive>(
  primitive: P,
  options: OptionsOf<PrimitiveOptions<P>>,
  extend?: (instance: Instance<P>) => RootExtension | undefined,
): Instance<P> {
  const id = Object.keys(primitive.slots).length ? React.useId() : ''
  const [instance] = React.useState(() => makeInstance(primitive, id, false, options))
  const root = roots.get(instance)!
  hold(root, () => instance.update(options))
  useIsoLayoutEffect(() => {
    instance.keep()
    instance.hydrated()
    root.mounted = true
    for (const bridge of root.derived) {
      bridge.version += 1
      bridge.notify?.()
    }
    root.derived.clear()
    return () => instance.destroy()
  }, [instance, root])
  const extension = extend?.(instance)
  useIsoLayoutEffect(
    () => void (instance.commit(), extension?.commit?.(), release(root)),
    [root, root.round, ...(extension?.deps ?? [])],
  )
  return instance
}

/**
 * What a root adds to its commit (a capability's): `commit` runs from the root's layout effect,
 * after the parts' own, whenever `deps` or the notifications its render held changed.
 */
export interface RootExtension {
  commit?: (() => void) | undefined
  deps?: readonly unknown[] | undefined
}

/** The base of the ids the root derives (its `useId`). */
export const rootId = (instance: AnyInstance) => roots.get(instance)!.id

/** An instance no root renders (a detached trigger's before its root mounts): never woken. */
export const detachedInstance = <P extends Primitive>(primitive: P): Instance<P> =>
  makeInstance(primitive, 'detached', true, {} as never)

/**
 * Runs a write made during a render (the root's options, a part's presence ending as it is
 * evaluated) with its notifications held until `release`, from a layout effect.
 */
function hold<T>(root: Root, fn: () => T): T {
  const outer = writing
  writing = root
  root.rendering += 1
  try {
    return fn()
  } finally {
    root.rendering -= 1
    writing = outer
  }
}
/** The root whose render writes: it holds what another instance's subscriber raises meanwhile. */
let writing: Root | undefined
/** Whether a render is writing: a runtime defers what upstream does in a layout effect. */
export const rendering = () => writing !== undefined

/** A write into the instance during the root's render (a capability's), held as `hold` holds. */
export const holdWrites = <T,>(instance: AnyInstance, fn: () => T): T =>
  hold(roots.get(instance)!, fn)

/**
 * A value of the instance's state read in render (a capability's): the caller renders again when
 * it changes, held like a part's notification while a render writes. `select` must be stable.
 */
export function useSelect<T>(instance: AnyInstance, select: (state: any, options: any) => T): T {
  const get = () => select(instance.state, instance.options)
  return React.useSyncExternalStore(subscriberOf(instance)(select), get, get)
}

/** One `subscribe` per instance and `select`, so React keeps the subscription across renders. */
const subscriberOf = memo((instance: AnyInstance) =>
  memo((select: (state: any, options: any) => unknown) => (notify: () => void) => {
    const held: Held = { version: 0, rendered: -1, notify }
    let last = select(instance.state, instance.options)
    return instance.watch((tracker) => {
      const value = select(instance.view(tracker).state, instance.view(tracker).options)
      if (!Object.is(value, last)) {
        last = value
        raise(roots.get(instance)!, held)
      }
    })
  }),
)

/** A changed value: notifies now, or holds the notification while a render writes. */
function raise(root: Root, held: Held) {
  held.version += 1
  const holder = root.rendering ? root : writing
  if (holder) {
    holder.held.add(held)
    holder.round += 1
  } else {
    held.notify?.()
  }
}

function release(root: Root) {
  const held = [...root.held]
  root.held.clear()
  for (const bridge of held) if (bridge.rendered !== bridge.version) bridge.notify?.()
}

/** `make` once per key. */
export function memo<K extends object, V>(make: (key: K) => V) {
  const cache = new WeakMap<K, V>()
  return (key: K) => {
    if (!cache.has(key)) cache.set(key, make(key))
    return cache.get(key)!
  }
}

const styleCache = new Map<string, React.CSSProperties>()
const styleOf = (text: string | undefined) =>
  text
    ? (styleCache.get(text) ?? styleCache.set(text, parseStyleObject(text)).get(text))
    : undefined

function setRef(ref: AnyRef, value: unknown) {
  if (typeof ref === 'function') {
    return ref(value)
  }
  if (ref) {
    ;(ref as React.RefObject<unknown>).current = value
  }
  return undefined
}

function createBridge(instance: AnyInstance, slot: SlotRecord, key: unknown): Bridge {
  const bridge: Bridge = {
    instance,
    slot,
    key,
    handle: instance.part(slot.name as never, { key }),
    root: roots.get(instance)!,
    version: 0,
    rendered: -1,
    seen: undefined,
    notify: undefined,
    props: {},
    bound: {},
    unbind: undefined,
    pending: {},
    getSnapshot: () => bridge.version,
  }
  return bridge
}

/** Subscribes to the cells `seen` read: a new value, or a woken part's new result, notifies. */
function subscriber(bridge: Bridge, seen: Omit<Seen, 'subscribe'>) {
  return (notify: () => void) => {
    bridge.notify = notify
    const asleep = !bridge.instance.awake && bridge.handle
    const stop = bridge.instance.watch((tracker) => {
      let changed = false
      for (let index = 0; index < seen.reads.length; index += 2) {
        const value = read(seen.reads[index] as ReactiveCell<unknown>, tracker)
        changed ||= !Object.is(value, seen.reads[index + 1])
      }
      changed &&= !asleep || !samePart(asleep.evaluate(asleep.props, tracker), seen.result)
      if (changed && bridge.version === seen.version) raise(bridge.root, bridge)
    })
    return () => {
      stop()
      if (bridge.notify === notify) {
        bridge.notify = undefined
      }
    }
  }
}

/** Evaluates the part when its version or its slot props changed since the last evaluation. */
function evaluate(bridge: Bridge, values: unknown[], keys: string[]) {
  const last = bridge.seen
  if (
    last &&
    last.version === bridge.version &&
    values.every((value, index) => Object.is(value, last.values[index]))
  ) {
    return last
  }
  const slotProps: Props = {}
  keys.forEach((key, index) => {
    slotProps[key] = values[index]
  })
  const reads: unknown[] = []
  const tracker: Tracker = {
    read<T>(cell: ReactiveCell<T>) {
      const value = cell.get()
      reads.push(cell, value)
      return value
    },
  }
  bridge.root.evaluating = bridge
  const result = hold(bridge.root, () => bridge.handle.evaluate(slotProps, tracker))
  bridge.root.evaluating = undefined
  const seen = { version: bridge.version, values, result, reads }
  bridge.seen = { ...seen, subscribe: subscriber(bridge, seen) }
  const bound: Props = { ...slotProps }
  for (const type of typesOf(bridge.slot)) {
    bound[`on${type}`] = (event: Event & Preventable) => {
      const pending = bridge.pending[type]
      bridge.pending[type] = undefined
      if (pending === true) {
        event.preventBaseUIHandler()
      } else if (!REACT_FIRST.has(type) && handlerOf(bridge.props, type)) {
        bridge.pending[type] = event
        return DEFER_PART
      }
    }
  }
  bridge.bound = bound
  return bridge.seen
}

/**
 * A part component's element and what it bound: the bridge its instance, slot and key pick, and the
 * id it registered. Its ref stays the same while the bridge changes (a detached trigger moving to
 * another root), so the author's ref sees no detach.
 */
interface Holder {
  bridge: Bridge
  node: Element | null
  bound: Bridge | undefined
  id: string | undefined
  registered: [string | undefined, () => void] | undefined
  refs: AnyRef[]
  /** Refs of a render that kept the element, given it from the layout effect. */
  next: AnyRef[] | undefined
  cleanups: unknown[]
  ref: ((element: Element | null) => (() => void) | undefined) | undefined
}

/** Binds the element to the holder's bridge (`bindPart`) and registers its id. */
function attach(holder: Holder) {
  const { bridge } = holder
  holder.bound = bridge
  bridge.unbind = bindPart(bridge.instance, bridge.slot.name, holder.node!, bridge.bound, {
    presence: !capabilitySlotsOf(bridge.instance.primitive).has(bridge.slot.name),
  })
  register(holder)
}

function register(holder: Holder) {
  const { bridge, id } = holder
  holder.registered?.[1]()
  holder.registered = [id, bridge.handle.register(id)]
}

function detach(holder: Holder) {
  holder.registered?.[1]()
  holder.registered = undefined
  holder.bound?.unbind?.()
  if (holder.bound) holder.bound.unbind = undefined
  holder.bound = undefined
}

/**
 * The element's ref: the part is bound while the element is attached, and the refs set. It stays
 * the same while the author's refs change, so a new ref callback does not unbind the part.
 */
function refOf(holder: Holder, refs: AnyRef[]) {
  const last = holder.next ?? holder.refs
  if (refs.length !== last.length || refs.some((ref, index) => ref !== last[index])) {
    if (holder.node) holder.next = refs
    else holder.refs = refs
  }
  holder.ref ??= (element) => {
    if (!element) return undefined
    holder.node = element
    takeRefs(holder)
    // The author's refs first, as a drawer's bind measures what they set; `bindFirst` binds first.
    if (holder.bridge.props.bindFirst) attach(holder)
    setRefs(holder, element)
    if (!holder.bridge.props.bindFirst) attach(holder)
    return () => {
      detach(holder)
      clearRefs(holder)
      holder.node = null
    }
  }
  return holder.ref
}

function takeRefs(holder: Holder) {
  if (holder.next) holder.refs = holder.next
  holder.next = undefined
}

function setRefs(holder: Holder, element: Element) {
  holder.cleanups = holder.refs.map((ref) => setRef(ref, element))
}

function clearRefs(holder: Holder) {
  holder.refs.forEach((ref, index) => {
    const cleanup = holder.cleanups[index]
    if (typeof cleanup === 'function') cleanup()
    else setRef(ref, null)
  })
  holder.cleanups = []
}

/** Gives the element to the refs a render changed, from the part's layout effect. */
function swapRefs(holder: Holder) {
  if (!holder.next || !holder.node) return
  clearRefs(holder)
  takeRefs(holder)
  setRefs(holder, holder.node)
}

/**
 * The user's React handler for a slot's event type: it gets React's event, preventable, then the
 * slot's handlers run on the native event (rule 9), unless it called `preventBaseUIHandler()`.
 */
function deliver(bridge: Bridge, type: string, handler: (event: unknown) => void) {
  return (event: React.SyntheticEvent & Partial<Preventable>) => {
    makeEventPreventable(event)
    handler(event)
    const pending = bridge.pending[type]
    bridge.pending[type] = undefined
    if (REACT_FIRST.has(type)) {
      bridge.pending[type] = event.baseUIHandlerPrevented || undefined
    } else if (typeof pending === 'object' && !event.baseUIHandlerPrevented) {
      bridge.unbind?.dispatch(pending)
      // A slot handler that stopped the native event stops React's, which a portal's parents get.
      if (pending.cancelBubble) event.stopPropagation()
      // React's event copied `defaultPrevented` as it was made; a slot handler's prevent shows on it.
      if (pending.defaultPrevented && !event.defaultPrevented) event.preventDefault()
    }
  }
}

const resolve = (value: unknown, state: unknown) =>
  typeof value === 'function' ? value(state) : value

export interface UsePartProps {
  className?: string | ((state: any) => string | undefined) | undefined
  style?: React.CSSProperties | ((state: any) => React.CSSProperties | undefined) | undefined
  render?:
    | React.ReactElement
    | ((props: Props, state: any) => React.ReactElement | null)
    | undefined
  /** A keyed slot's `key` prop, which React keeps for itself; `bindFirst`, see `refOf`. */
  partKey?: unknown
  bindFirst?: boolean | undefined
  [prop: string]: unknown
}

/**
 * Renders a part of `instance`: the slot's attributes merged with the props (an author's prop or
 * a `render` element's attribute wins, and an id list joins the author's ids and the slot's),
 * `render`, `className` and `style` given the slot's state (a slot's own `style` attribute
 * under them), the user's handlers for the slot's events given React's event before the slot's
 * own, and nothing while the slot is absent.
 */
export function usePart(
  instance: AnyInstance,
  slot: string,
  props: UsePartProps,
  tag: string = 'div',
): React.ReactElement | null {
  const record = instance.primitive.slots[slot] as SlotRecord
  const key = props.partKey
  const holderRef = React.useRef<Holder | null>(null)
  const holder = (holderRef.current ??= {
    ...EMPTY_HOLDER,
    bridge: createBridge(instance, record, key),
  })
  const last = holder.bridge
  if (last.instance !== instance || last.slot !== record || last.key !== key) {
    holder.bridge = createBridge(instance, record, key)
  }
  const { bridge } = holder
  const { render, className, style } = props
  const merged = React.isValidElement(render)
    ? mergeProps(props, render.props as Props)
    : (props as Props)
  const outer = (bridge.props = withEventsAfterParts(instance.primitive, slot, merged))
  const keys = Object.keys(record.props)
  const seen = evaluate(
    bridge,
    keys.map((name) => (name === 'key' ? key : props[name])),
    keys,
  )
  bridge.rendered = React.useSyncExternalStore(
    seen.subscribe,
    bridge.getSnapshot,
    bridge.getSnapshot,
  )
  const { result } = seen
  const authorId = outer.id as string | undefined
  const id =
    authorId ??
    result.attrs.id ??
    (targetsOfMemo(instance.primitive).has(slot) ? idOf(bridge.root, slot, key) : undefined)
  if (result.present && id !== undefined) {
    hold(bridge.root, () => instance.part(slot as never, { key }).register(id))
  }
  holder.id = id
  const inner = (React.isValidElement(render) ? render.props : {}) as Props
  const ref = refOf(holder, [props.ref as AnyRef, inner.ref as AnyRef].flat())
  useIsoLayoutEffect(() => {
    swapRefs(holder)
    if (holder.node && holder.bound !== bridge) {
      detach(holder)
      attach(holder)
    } else if (holder.node && holder.registered?.[0] !== id) {
      register(holder)
    }
    // A `render` that drops the ref: the id is registered here and released with the part.
    const dropped = !holder.node && result.present
    if (dropped) register(holder)
    bridge.unbind?.update(bridge.bound)
    release(bridge.root)
    return dropped ? () => detach(holder) : undefined
  }, [bridge, seen, id, holder.next])
  if (!result.present) {
    return null
  }

  const element: Props = {}
  // A slot prop is the part's own: a `render` element's prop of that name is its element's.
  const skipped = new Set(['render', 'className', 'style', 'partKey', 'ref', 'bindFirst'])
  for (const name of keys) if (!(name in inner)) skipped.add(name)
  const types = typesOf(record)
  const held = record.press.length > 0 && isHeld(result.state)
  for (const name of Object.keys(outer)) {
    const type = name === 'onDoubleClick' ? 'dblclick' : name.toLowerCase().slice(2)
    if (skipped.has(name)) {
      continue
    }
    if (held && name.startsWith('on') && DISABLED_PRESS_TYPES.has(type)) {
      if (types.includes(type)) element[name] = deliver(bridge, type, NOOP)
      continue
    }
    element[name] =
      name.startsWith('on') && types.includes(type) && typeof outer[name] === 'function'
        ? deliver(bridge, type, outer[name] as (event: unknown) => void)
        : outer[name]
  }
  for (const [name, value] of Object.entries(result.attrs)) {
    // `defaultValue` is React's name for the `value` attribute of an uncontrolled control.
    const reactName =
      name === 'value' && isDefaultValue(instance) ? 'defaultValue' : (reactNames()[name] ?? name)
    const own = keys.includes(reactName) ? undefined : outer[reactName]
    if (name === 'style') {
      continue
    }
    // An author's `aria-hidden={undefined}` removes a part's `aria-hidden`, as upstream's
    // `mergeProps` let it; other attributes keep theirs (a wrapper forwards `undefined` labels).
    const authored = own !== undefined || (name === 'aria-hidden' && name in outer)
    if (authored || (value === undefined && reactName !== 'checked')) {
      if (name === 'aria-describedby' && value) element[reactName] = joinIds(own as string, value)
      continue
    }
    // A controlled checkbox stays controlled: `checked` is `false`, never left out.
    element[reactName] = BOOLEAN.has(reactName)
      ? value !== undefined || (reactName === 'checked' ? false : undefined)
      : reactName === 'tabIndex'
        ? Number(value)
        : value
  }
  if (types.includes('change') && element.onChange === undefined) {
    // The slot's `change` runs through `bindPart`; React wants a handler beside `checked`.
    element.onChange = NOOP
  }
  element.id = id
  const state = result.state
  const classes = [resolve(inner.className, state), resolve(className, state)].filter(Boolean)
  element.className = classes.length ? classes.join(' ') : undefined
  const styles = [
    styleOf(result.attrs.style),
    resolve(style, state),
    resolve(inner.style, state),
  ].filter(Boolean)
  element.style = styles.length > 1 ? Object.assign({}, ...styles) : styles[0]
  element.ref = ref
  // A `render` element that renders through its own `render` (`<ContextMenu.Trigger render={<tr />} />`).
  if (inner.render !== undefined) element.render = inner.render
  if (typeof render === 'function') return render(element, state)
  if (!render && tag === 'button') element.type ??= 'button'
  return React.createElement(React.isValidElement(render) ? render.type : tag, element)
}

export type Tags<P extends Primitive> = { readonly [K in SlotName<P>]?: string }

/**
 * A renderer capability a root implements (rule 6, `primitive-form.tsx`): it runs in the root's
 * render with the root's options and its part's props, and returns the props the root's part
 * renders with, what renders after it (the hidden inputs) and its part of the root's commit.
 */
export type RootCapability = ((
  instance: AnyInstance,
  options: Props,
  props: Props,
) => RootExtension & { props: Props; after?: React.ReactNode }) & {
  /** Options the root writes in its layout effect, after its parts' ref callbacks (upstream's synced props). */
  deferred?: readonly string[]
}

export const popupCapability = (primitive: Primitive): Props | undefined =>
  primitive.capabilities.popup
const contexts = new Map<unknown, React.Context<AnyInstance | null>>()
/** The context a primitive's parts read their instance from, one per family (`nest`) or primitive. */
export const instanceContext = memo((primitive: Primitive) => {
  const key = popupCapability(primitive)?.nest ?? primitive
  if (!contexts.has(key)) contexts.set(key, React.createContext<AnyInstance | null>(null))
  return contexts.get(key)!
})

/** The instance of the root the part is placed within. */
export function useRootInstance(Context: React.Context<AnyInstance | null>, component: string) {
  const instance = React.useContext(Context)
  if (!instance) {
    throw new Error(
      `Base UI: ${component}RootContext is missing. ` +
        `${component} parts must be placed within <${component}.Root>.`,
    )
  }
  return instance
}

export const pascal = (name: string) => name.split('-').map(capitalize).join('')

export type PartProps<P extends Primitive, K extends SlotName<P>> = Omit<
  React.HTMLAttributes<HTMLElement>,
  'className' | 'style'
> &
  Omit<SlotPropsOf<P, K>, 'key'> & {
    className?: string | ((state: SlotStateOf<P, K>) => string | undefined) | undefined
    style?:
      | React.CSSProperties
      | ((state: SlotStateOf<P, K>) => React.CSSProperties | undefined)
      | undefined
    render?:
      | React.ReactElement
      | ((props: Props, state: SlotStateOf<P, K>) => React.ReactElement | null)
      | undefined
    ref?: React.Ref<HTMLElement> | undefined
  } & (SlotPropsOf<P, K> extends { key: infer Key } ? { partKey: Key } : {})

type RootProps<P extends Primitive> = OptionsOf<PrimitiveOptions<P>> & {
  children?: React.ReactNode
} & ('root' extends keyof Tags<P> ? Partial<PartProps<P, 'root' & SlotName<P>>> : {})

export type Parts<P extends Primitive, T> = {
  Root: React.FC<RootProps<P>>
} & {
  [K in keyof T & SlotName<P> as K extends 'root' ? never : Capitalize<K>]: React.FC<
    PartProps<P, K>
  >
}

/**
 * The parts of a primitive (02 · Generic renderers): `Root`, which makes the instance and renders
 * the `root` slot when `tags` has one, and one part per other slot of `tags`, rendered as that
 * tag unless `render` says otherwise.
 */
export function createParts<P extends Primitive, const T extends Tags<P>>(
  primitive: P,
  tags: T,
  capability?: RootCapability,
): Parts<P, T> {
  const Context = instanceContext(primitive)
  const component = pascal(primitive.name)
  const parts: Record<string, React.FC<any>> = {}
  const named = (slot: string) => {
    const Part = (props: UsePartProps) =>
      usePart(
        useRootInstance(Context, component),
        slot,
        props,
        (tags as Record<string, string>)[slot],
      )
    Part.displayName = `${capitalize(primitive.name)}${capitalize(slot)}`
    return Part
  }
  parts.Root = rootOf(primitive, 'root' in tags ? named('root') : undefined, capability)
  for (const slot of Object.keys(tags)) {
    if (slot !== 'root') {
      parts[capitalize(slot)] = named(slot)
    }
  }
  return parts as never
}

/** The root of a slotless primitive (a provider), with no part code in its bundle. */
export const createProvider = <P extends Primitive>(primitive: P): React.FC<RootProps<P>> =>
  rootOf(primitive)

function rootOf(primitive: Primitive, RootPart?: React.FC<any>, capability?: RootCapability) {
  const Context = instanceContext(primitive)
  const options = new Set(optionKeys(primitive))
  function Root(props: Props) {
    const rootOptions: Props = {}
    const rest: Props = {}
    for (const [name, value] of Object.entries(props)) {
      ;(options.has(name) ? rootOptions : rest)[name] = value
    }
    let control: ReturnType<RootCapability> | undefined
    const instance = usePrimitive(
      primitive,
      rootOptions as never,
      capability && ((made) => (control = capability(made, rootOptions, rest))),
    )
    const part = RootPart ? <RootPart {...(control?.props ?? rest)} /> : rest.children
    // A slotless root (a provider) renders its children alone: a second child forks React's ids.
    const after = RootPart || control ? [control?.after] : []
    return React.createElement(Context.Provider, { value: instance }, part as never, ...after)
  }
  Root.displayName = `${capitalize(primitive.name)}Root`
  return Root
}
