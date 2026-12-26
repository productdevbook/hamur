/**
 * The generic Vue renderer (02 · Generic renderers, Vue): renders any primitive's slots as parts.
 * It imports core, dom and Vue only, never a component.
 *
 * - A part evaluates its slot in its render function, once per render, through a tracker that
 *   records the cells it read and their values. After the render it subscribes to those cells
 *   (`instance.watch`); a cell that holds another value raises the part's `version` (a
 *   `shallowRef` its render reads), so it renders again only for what its last evaluation read.
 *   `live` attributes, written by `bindPart`, never render it.
 * - A root writes its options into the instance in a `pre` watcher, which runs before its own
 *   render and its parts' renders in the same flush.
 * - Ids and the references between parts are made during render, so the server's HTML carries
 *   them: a part registers its id when it is evaluated, and a reference to a part that renders
 *   later in the tree appears once the page has mounted.
 */
import {
  camelize,
  cloneVNode,
  Comment,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  isRef,
  normalizeClass,
  normalizeStyle,
  onMounted,
  onScopeDispose,
  onUpdated,
  provide,
  shallowRef,
  ssrContextKey,
  useId,
  watch,
} from 'vue'
import type {
  ComponentInternalInstance,
  HTMLAttributes,
  InjectionKey,
  ShallowRef,
  VNode,
} from 'vue'
import { createInstance } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Instance,
  OptionDescriptor,
  OptionDescriptors,
  OptionsOf,
  Primitive,
  PrimitiveOptions,
  SlotName,
  SlotPropsOf,
  SlotRecord,
  SlotStateOf,
} from '@hamur/ui-core/primitive/index'
import type { ReactiveCell } from '@hamur/ui-core/controllable-state'
import { makeEventPreventable, parseStyleText } from '@hamur/ui-core/props'
import {
  DISABLED_PRESS_TYPES,
  bindPart,
  isHeld,
  slotEventTypes as typesOf,
} from '@hamur/ui-dom/primitive/index'
import { textareaContent } from '@hamur/ui-dom/primitive/attributes'
import type { Unbind } from '@hamur/ui-dom/primitive/index'
import { controls as fullControls } from '@hamur/ui-dom/primitive/controls'
import type { PartControls } from '@hamur/ui-dom/primitive/controls'

/** Whether the component being set up renders on the server (`vue/server-renderer`). Call it in setup. */
export function isServerRendering() {
  const provides = getCurrentInstance()?.appContext.provides as Record<symbol, unknown> | undefined
  return provides?.[ssrContextKey as symbol] != null
}

/** Whether the component being set up takes over server markup (hydration). Call it in setup or the first render. */
export function isHydrating() {
  const instance = getCurrentInstance()
  const node = instance?.vnode.el as Node | null | undefined
  return node != null && node.isConnected && !instance!.isMounted && !instance!.parent?.isMounted
}

// A part that renders more than one root exposes its element as `rootRef`; its `$el` is the fragment's first node.
export function toElement(value: any) {
  return value?.rootRef?.current ?? value?.$el ?? value
}

const isComponentInstance = (value: unknown): value is { $el: unknown } =>
  typeof value === 'object' && value !== null && !isRef(value) && '$el' in value

/** The element a prop names: a `ref`, a `{ current }` object or a component instance is read; anything else is returned as it is. */
export function resolveElementTarget<T = unknown>(value: unknown): T {
  let resolved = value
  if (isRef(resolved)) {
    resolved = resolved.value
  } else if (
    !isComponentInstance(resolved) &&
    typeof resolved === 'object' &&
    resolved !== null &&
    'current' in resolved
  ) {
    resolved = (resolved as { current: unknown }).current
  }
  return (isComponentInstance(resolved) ? (toElement(resolved) ?? null) : resolved) as T
}

type Props = Record<string, unknown>
/** Applies a part's inline style to its element itself (`createStyleApplier`): Vue's patch is left out. */
export interface StyleApplier {
  set(style: Record<string, unknown>): Record<string, unknown> | undefined
  reset(): void
}
type Children = ((slot: { state: any }) => VNode[]) | undefined

const roots = new WeakMap<AnyInstance, string>()
const writers = new WeakMap<
  AnyInstance,
  Set<{
    write(): void
    commit(): void
    attach(): unknown
    /** Whether what the part read has changed since its render, which it renders again for. */
    refresh(): boolean
    vm: ComponentInternalInstance | null
  }>
>()
const SCALARS = ['string', 'number', 'boolean', 'enum', 'id']
const TYPES: Record<string, unknown> = {
  string: String,
  number: Number,
  boolean: Boolean,
  callback: [Function, Array],
  id: String,
}

/** Options and slot props a renderer fills (a popup's `renderer`, `nodeId`): not props. */
const INTERNAL_OPTIONS = new Set(['renderer', 'nodeId', 'parentId'])

const derivedId = (root: string, slot: string, key: unknown) =>
  `${root}-${slot}${key === undefined ? '' : `-${String(key)}`}`

const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)
export const pascal = (name: string) => name.split('-').map(capitalize).join('')

/** A Vue prop from a descriptor. `default` is `undefined` for a controlled key and a boolean. */
const declare = (descriptor: OptionDescriptor, key?: string) => ({
  type: TYPES[descriptor.kind] ?? (descriptor.bare ? [Boolean, String] : null),
  default:
    !key && !descriptor.controlled && SCALARS.includes(descriptor.kind)
      ? descriptor.default
      : undefined,
  required: !key && descriptor.required,
})

/** The props a root takes as options: each descriptor key, and `defaultX`, `onXChange`. */
function optionProps(descriptors: OptionDescriptors) {
  const props: Record<string, unknown> = {}
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (INTERNAL_OPTIONS.has(key) || descriptor.internal) continue
    props[key] = declare(descriptor)
    if (descriptor.controlled) {
      props[`default${capitalize(key)}`] = declare(descriptor, key)
      props[`on${capitalize(key)}Change`] = { type: Function, default: undefined }
    }
  }
  return props
}

const COMMON = {
  className: { type: null, default: undefined },
  style: { type: null, default: undefined },
  render: { type: null, default: undefined },
  partKey: { type: null, default: undefined },
}

const refTargets = new WeakMap<Primitive, Set<string>>()
/** The slots another slot's `ref` entry names: the parts that render a generated id. */
function targetsOf(primitive: Primitive) {
  let targets = refTargets.get(primitive)
  if (!targets) {
    targets = new Set()
    for (const slot of Object.values<SlotRecord>(primitive.slots)) {
      for (const entry of Object.values(slot.attrs)) {
        if (typeof entry === 'object' && entry !== null && '~ref' in entry) {
          for (const target of entry['~refs'] ?? [entry['~ref']]) targets.add(target)
        }
      }
    }
    refTargets.set(primitive, targets)
  }
  return targets
}

const capabilitySlotSets = new WeakMap<Primitive, Set<string>>()
/** The slots a capability adds and the renderer renders (the hidden inputs): never animated. */
function capabilitySlots(primitive: Primitive) {
  let slots = capabilitySlotSets.get(primitive)
  if (!slots) {
    slots = new Set()
    for (const capability of Object.values(primitive.capabilities)) {
      for (const name of (capability.slots as string[] | undefined) ?? []) slots.add(name)
    }
    capabilitySlotSets.set(primitive, slots)
  }
  return slots
}

/** The lower-case listener name of an attribute: React's `onDoubleClick` listens for `dblclick`. */
const listenerOf = (name: string) => {
  const lower = name.toLowerCase()
  return lower === 'ondoubleclick' ? 'ondblclick' : lower
}

/** The user's handlers for an event type among the attributes (`onKeydown`, `onKeyDown`). */
export function handlersOf(attrs: Props, type: string): ((event: Event) => void)[] {
  for (const key in attrs) {
    if (listenerOf(key) === `on${type}`) {
      return ([] as ((event: Event) => void)[]).concat((attrs[key] ?? []) as never)
    }
  }
  return []
}

/**
 * A roving item's `onFocusin` is a spelling of its `onFocus` (React's `onFocus` bubbles): it runs
 * first with the same event, so its `preventBaseUIHandler()` skips the item's own handlers too.
 */
export function focusinAsFocus(attrs: Props, merged: Props): Props {
  const focusin = handlersOf(attrs, 'focusin')
  if (!focusin.length) return merged
  const next: Props = {}
  for (const key in merged) if (!/^on(focusin|focus)$/i.test(key)) next[key] = merged[key]
  const focus = handlersOf(merged, 'focus')
  next.onFocus = (event: Event) => {
    makeEventPreventable(event)
    for (const handler of focusin) handler(event)
    if (!(event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented) {
      for (const handler of focus) handler(event)
    }
  }
  return next
}

const LISTENER_SUFFIX = /(Capture|Once|Passive)*$/
/** `onMouseMove` as `onMousemove`: Vue would hyphenate it and listen for `mouse-move`. */
function domListener(name: string) {
  if (!/^on[A-Z]/.test(name) || name.includes(':') || name.startsWith('onVnode')) return name
  const suffix = LISTENER_SUFFIX.exec(name)![0]
  const event = name.slice(2, name.length - suffix.length)
  return `on${event[0]}${event.slice(1).toLowerCase()}${suffix}`
}

export const callAll = (handler: unknown, args: unknown[]) => {
  for (const fn of ([] as Function[]).concat(handler as never)) fn?.(...args)
}

/**
 * The `onKeyChange` option of a model Vue spells `v-model:key` that the primitive does not flag as
 * controlled: calls the app's `onKeyChange`, then `onUpdate:key` after a change nobody canceled.
 */
export function modelChange(props: Props, attrs: Props, key: string) {
  const name = `on${capitalize(key)}Change`
  const emitted = new Set<string>()
  const once = (listener: string, args: unknown[]) => {
    if (attrs[listener] && !emitted.has(listener)) {
      emitted.add(listener)
      callAll(attrs[listener], args)
    }
  }
  return (value: unknown, details: { isCanceled?: boolean } | undefined) => {
    callAll(props[name], [value, details])
    once(`${name}Once`, [value, details])
    if (!details?.isCanceled) {
      callAll(attrs[`onUpdate:${key}`], [value])
      once(`onUpdate:${key}Once`, [value])
    }
  }
}

/** `attrs` without the `onUpdate:` listeners of `keys`, which `modelChange` calls. */
export function withoutModels(attrs: Props, keys: readonly string[]) {
  const rest = { ...attrs }
  for (const key of keys) {
    delete rest[`onUpdate:${key}`]
    delete rest[`onUpdate:${key}Once`]
    delete rest[`on${capitalize(key)}ChangeOnce`]
  }
  return rest
}

/**
 * A style attribute as an object: Vue writes a string through `cssText`, which would remove the
 * custom properties the positioning writes to the element itself.
 */
export const styleObject = (text: unknown) =>
  typeof text === 'string' ? parseStyleText(text) : text

// Vue's server renderer hyphenates `WebkitUserSelect` to `webkit-user-select`, dropping the dash.
const VENDOR_KEY = /^(Webkit|Moz|Ms|O)[A-Z]/
function keepVendorDash(style: unknown) {
  if (!style || typeof style !== 'object' || Array.isArray(style)) return style
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(style)) {
    const name = VENDOR_KEY.test(key)
      ? `-${key.replace(/[A-Z]/g, (c, i) => (i ? `-${c}` : c)).toLowerCase()}`
      : key
    out[name] = value
  }
  return out
}

const resolve = (value: unknown, state: unknown) =>
  typeof value === 'function' ? value(state) : value

const same = (a: Props, b: Props) => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => Object.is(a[key], b[key]))
}

/**
 * Makes a root's instance (rule 8) from `options`, a getter the instance follows: a change of
 * what it reads writes the instance before the root renders. The instance is kept once mounted
 * and destroyed with the component's scope.
 */
export function usePrimitive<P extends Primitive>(
  primitive: P,
  options: () => OptionsOf<PrimitiveOptions<P>>,
): Instance<P> {
  // A primitive with no slot renders nothing: a `useId` call would renumber the ids below it.
  const uid = Object.keys(primitive.slots).length ? useId() : ''
  let mounted = false
  const instance = createInstance(primitive, {
    host: {
      env: isServerRendering() ? 'server' : 'browser',
      id: (slot, key) => (mounted ? undefined : derivedId(uid, slot, key)),
    },
    options: options(),
  })
  roots.set(instance, uid)
  watch(options, (next) => instance.update(next), { flush: 'pre' })
  onMounted(() => {
    mounted = true
    instance.keep()
    instance.hydrated()
  })
  onScopeDispose(() => instance.destroy())
  return instance
}

const instanceKeys = new Map<unknown, InjectionKey<AnyInstance>>()
/** The key a root provides its instance under: one per primitive, one per family (`nest`). */
export function instanceKey(primitive: Primitive) {
  const family = (primitive.capabilities.popup as Props | undefined)?.nest ?? primitive
  if (!instanceKeys.has(family)) instanceKeys.set(family, Symbol(primitive.name))
  return instanceKeys.get(family)!
}

/** The root's instance, or `null` outside a root. */
export const injectInstance = (primitive: Primitive) =>
  inject<AnyInstance | null>(instanceKey(primitive), null)

/** An instance no root renders (a detached trigger's before its root attaches): never woken. */
export function detachedInstance<P extends Primitive>(
  primitive: P,
  options: Props = {},
): Instance<P> {
  return createInstance(primitive, {
    host: { env: isServerRendering() ? 'server' : 'browser' },
    options: options as never,
  })
}

/**
 * Renders what `instance`'s root and parts wait to render before it returns (React's
 * `flushSync`): the root's ancestors top-down, each only when it has a pending update, then the
 * parts, whose new elements bind at once, as Vue binds a part with a life once it has mounted.
 */
export function renderNow(instance: AnyInstance, root: ComponentInternalInstance) {
  const chain: ComponentInternalInstance[] = []
  for (let vm: ComponentInternalInstance | null = root; vm; vm = vm.parent) chain.unshift(vm)
  const parts = [...(writers.get(instance) ?? [])]
  for (const vm of [...chain, ...parts.map((part) => part.vm)]) {
    if (vm?.isMounted && !vm.isUnmounted) vm.job()
  }
  for (const part of parts) part.attach()
  // A part that read a reference its own render registered (a trigger's name) renders again.
  const stale = parts.filter((part) => part.refresh())
  for (const part of stale) part.vm?.job()
}

/** A ref of what `select` reads from the instance's state, following it. */
export function useSelect<T>(instance: AnyInstance, select: (state: any) => T): ShallowRef<T> {
  const value = shallowRef(select(instance.state))
  const stop = instance.watch((tracker) => {
    value.value = select(instance.view(tracker).state)
  })
  onScopeDispose(stop)
  return value
}

const shared = new WeakMap<AnyInstance, Map<unknown, ShallowRef<unknown>>>()

/**
 * A ref of what `select` reads from the instance's state and options, one per instance and `select`
 * for every caller. It needs no effect scope and ends with the instance, so a render function or a
 * functional component may call it, as a reader of a provider's option does.
 */
export function useOption<T>(
  instance: AnyInstance,
  select: (state: any, options: any) => T,
): ShallowRef<T> {
  let selects = shared.get(instance)
  if (!selects) shared.set(instance, (selects = new Map()))
  let value = selects.get(select) as ShallowRef<T> | undefined
  if (!value) {
    const made = (value = shallowRef(select(instance.state, instance.options)))
    selects.set(select, made)
    instance.watch((tracker) => {
      const view = instance.view(tracker)
      made.value = select(view.state, view.options)
    })
  }
  return value
}

export interface UsePartProps {
  className?: string | ((state: any) => string | undefined) | undefined
  style?: unknown
  render?: VNode | ((props: Props, state: any) => VNode | null) | undefined
  /** A keyed slot's `key`, which Vue keeps for itself. */
  partKey?: unknown
  [prop: string]: unknown
}

/**
 * Called in a component's `setup`; returns the function that renders the part of `instance` in
 * the component's render function: the slot's attributes merged with `attrs` (an author's
 * attribute or a `render` element's wins, `aria-describedby` joins both lists), `render`,
 * `className` and `style` given the slot's state, the user's handlers for the slot's events run
 * first by `bindPart`, the default slot given `{ state }`, and nothing while the slot is absent.
 * While its binding is `watching`, a part's `watchProps` listeners are called after every update
 * that patched it, not only after one that changed its props.
 */
export const makePart = (controls?: PartControls) =>
  function usePart(
    of: AnyInstance | (() => AnyInstance),
    slot: string,
    tag: string | (() => string) = 'div',
    onElement?: (element: Element | undefined) => void,
    committed: boolean | 'mounted' = false,
    applier?: () => StyleApplier | undefined,
  ) {
    const read = typeof of === 'function' ? of : () => of
    const server = isServerRendering()
    const hydrating = committed === true && isHydrating()
    let instance = read()
    const record = instance.primitive.slots[slot] as SlotRecord
    const descriptors = record.props as Record<string, OptionDescriptor>
    const names = Object.keys(descriptors)
    const targeted = targetsOf(instance.primitive).has(slot)
    const types = typesOf(record)
    const presence = !capabilitySlots(instance.primitive).has(slot)
    const own = new Set(types.map((type) => `on${type}`))
    const pressable = record.press.length > 0
    const current = {
      attrs: {} as Props,
      bound: {} as Props,
      dirty: false,
      gated: false,
      outer: false,
      write: undefined as (() => void) | undefined,
    }
    const forward: Props = {}
    for (const type of types) {
      forward[`on${type}`] = (event: Event) => {
        if (current.gated && DISABLED_PRESS_TYPES.has(type)) return
        for (const handler of handlersOf(current.attrs, type)) handler(event)
      }
    }
    const version = shallowRef(0)
    let count = 0
    let reads: unknown[] = []
    let stop: (() => void) | undefined
    let unregister: (() => void) | undefined
    let registered: string | undefined
    let unbind: Unbind | undefined
    let target: Element | undefined
    let holder: any

    // Vue renders in a microtask. A `value` the primitive shows is the element's value as soon as its
    // state changes, and again after the part's `input` and `change` handling (React's controlled input); a part
    // that watches its commits (`watchProps`) is told of one then too when its instance commits
    // eagerly (`commitEagerly`: React's `flushSync`).
    const commit = () => {
      if (unbind?.watching) unbind.update({ ...current.bound })
    }
    const refresh = () => {
      subscribe()
      const seen = reads
      let stale = false
      for (let index = 0; index < seen.length; index += 2) {
        stale ||= !Object.is((seen[index] as ReactiveCell<unknown>).get(), seen[index + 1])
      }
      if (stale) version.value = ++count
      return stale
    }
    const writeShown = () => current.write?.()
    const listen = (
      element: Element,
      type: string,
      listener: (event: Event) => void,
      capture = false,
    ) => {
      const handler = controls
        ? controls.listen(instance, types, type, element, listener, self, writers)
        : listener
      if (!handler) return () => {}
      element.addEventListener(type, handler, capture)
      return () => element.removeEventListener(type, handler, capture)
    }

    const subscribe = () => {
      stop?.()
      stop = undefined
      const seen = reads
      if (seen.length) {
        stop = instance.watch((tracker) => {
          let changed = false
          for (let index = 0; index < seen.length; index += 2) {
            const cell = seen[index] as ReactiveCell<unknown>
            const value = tracker ? tracker.read(cell) : cell.get()
            changed ||= !Object.is(value, seen[index + 1])
          }
          if (changed) {
            version.value = ++count
            controls?.changed(instance, commit)
          }
        })
      }
    }
    // A function ref is called while Vue builds the element, before it is in the document. A part
    // whose `bind` needs a committed element (React's refs run in the commit) binds once its
    // component has mounted or updated (`committed`); the others bind with the ref, which is
    // before a ref on the component itself is called.
    let attached: Element | undefined
    let boundKey: unknown
    let lastState: Props | undefined
    const attach = () => {
      if (attached === target) return false
      unbind?.()
      unbind = undefined
      attached = target
      if (target)
        unbind = bindPart(instance, slot, target, current.bound, {
          presence,
          listen,
          outer: current.outer,
        })
      return true
    }
    const self = { write: writeShown, commit, attach, refresh, vm: getCurrentInstance() }
    onMounted(() => {
      subscribe()
      // The controller rewrites the server's attributes (a panel's `until-found`), so it binds after
      // hydration has compared them.
      if (hydrating) void Promise.resolve().then(attach)
      else attach()
      if (!writers.has(instance)) writers.set(instance, new Set())
      writers.get(instance)!.add(self)
      // The attribute only acts while the page loads: a part mounted later is focused here.
      const autofocus = current.attrs.autofocus ?? current.attrs.autoFocus
      if (autofocus !== undefined && autofocus !== false)
        (target as HTMLElement | undefined)?.focus()
    })
    onUpdated(() => {
      subscribe()
      if (attach()) {
        current.dirty = false
      } else if (current.dirty || unbind?.watching) {
        current.dirty = false
        unbind?.update(unbind?.watching ? { ...current.bound } : current.bound)
      }
    })
    onScopeDispose(() => {
      stop?.()
      unregister?.()
      writers.get(instance)?.delete(self)
      controls?.drop(instance, self)
    })

    // Vue calls a function ref again on every update, so a part binds again only for a new element.
    const setRef = (value: any = holder) => {
      holder = value
      // A component that rendered nothing has a comment for its `$el`.
      let tree: VNode | undefined = value?.$?.subTree
      while (tree?.component) tree = tree.component.subTree
      const element: Element | undefined = (tree?.type !== Comment && toElement(value)) || undefined
      if (element !== target) {
        target = element
        if (!element || !committed) attach()
        onElement?.(element)
      }
    }

    return (props: UsePartProps, attrs: Props, children?: Children): VNode | null => {
      void version.value
      const next = read()
      if (next !== instance) {
        // The part follows another instance (a detached trigger's handle attached): its element stays.
        stop?.()
        stop = undefined
        unregister?.()
        unregister = registered = undefined
        unbind?.()
        unbind = attached = undefined
        controls?.drop(instance, self)
        instance = next
      }
      current.attrs = attrs
      const key = props.partKey
      // A keyed part whose key changed (a thumb that lost a sibling) binds again under the new one.
      if (!Object.is(key, boundKey)) {
        boundKey = key
        if (attached) {
          unbind?.()
          unbind = attached = undefined
        }
      }
      const slotProps: Props = {}
      for (const name of names) {
        const value = props[name === 'key' ? 'partKey' : camelize(name)]
        slotProps[name] = descriptors[name].kind === 'element' ? resolveElementTarget(value) : value
      }
      reads = []
      const handle = instance.part(slot as never, { key })
      const result = handle.evaluate(slotProps, {
        read(cell) {
          const value = cell.get()
          reads.push(cell, value)
          return value
        },
      })
      current.write = controls?.shown(
        instance,
        handle,
        slotProps,
        result.attrs.value,
        server,
        self,
        () => target,
      )
      const bound = { ...slotProps, ...forward }
      if (!same(bound, current.bound)) {
        current.bound = bound
        current.dirty = true
      }
      const render = props.render as UsePartProps['render']
      current.outer = typeof render === 'object' && typeof render.type !== 'string'
      const inner = (render && typeof render === 'object' ? render.props : undefined) ?? {}
      const id =
        (attrs.id as string | undefined) ??
        (inner.id as string | undefined) ??
        result.attrs.id ??
        (targeted && roots.has(instance) ? derivedId(roots.get(instance)!, slot, key) : undefined)
      const wanted = targeted && result.present ? id : undefined
      if (wanted !== registered) {
        unregister?.()
        registered = wanted
        unregister = wanted === undefined ? undefined : handle.register(wanted)
      }
      if (!result.present) {
        return null
      }

      current.gated = pressable && isHeld(result.state)
      const tagName = typeof tag === 'function' ? tag() : tag
      // The server writes `autofocus`: `autoFocus` would hydrate as another attribute.
      const attributeName = (name: string) =>
        name === 'autoFocus'
          ? 'autofocus'
          : (controls?.attr(instance, name, render, tagName, server, true) ?? domListener(name))
      const element: Props = {}
      for (const name in attrs) {
        const lower = name.toLowerCase()
        if (own.has(listenerOf(name))) continue
        element[attributeName(name)] =
          pressable && lower.startsWith('on') && DISABLED_PRESS_TYPES.has(lower.slice(2))
            ? (...args: unknown[]) => void (current.gated || callAll(attrs[name], args))
            : attrs[name]
      }
      const written = new Map<string, unknown>()
      for (const source of [inner, element]) {
        for (const name in source) written.set(name.toLowerCase(), source[name])
      }
      for (const name in result.attrs) {
        const author = written.get(name.toLowerCase())
        if (author === undefined) {
          if (result.attrs[name] === undefined) continue
          // An author's `aria-hidden` replaces the slot's, even when it is `undefined`.
          if (name === 'aria-hidden' && written.has(name)) continue
          const special = controls?.attr(instance, name, render, tagName, server)
          if (special === null) continue
          element[special ?? name] =
            name === 'tabindex' ? Number(result.attrs[name]) : result.attrs[name]
        } else if (name === 'aria-describedby' && result.attrs[name]) {
          element[name] = [
            ...new Set(`${author} ${result.attrs[name]}`.split(' ').filter(Boolean)),
          ].join(' ')
        }
      }
      if (id !== undefined) element.id = id
      // The same object while nothing it holds changes (a `render` function may compare it).
      const state = (
        lastState && same(lastState, result.state as Props) ? lastState : result.state
      ) as Props
      lastState = state
      // `className` first: a part's own classes (the viewport's) come before the author's `class`.
      const classes = normalizeClass([resolve(props.className, state), attrs.class])
      const style = resolve(props.style, state)
      const styles = [styleObject(result.attrs.style), style].filter(
        (value) => value && !(typeof value === 'object' && !Object.keys(value).length),
      )
      delete element.class
      delete element.style
      if (classes) element.class = classes
      // Without a style Vue would remove the attribute, and with it what positioning wrote there.
      const styler = applier?.()
      if (styler) {
        const applied = styler.set((normalizeStyle(styles) ?? {}) as Record<string, unknown>)
        if (applied && Object.keys(applied).length) element.style = keepVendorDash(applied)
      } else if (styles.length) element.style = keepVendorDash(normalizeStyle(styles))
      else if (!server) element.style = {}
      element.ref = setRef
      // A component given by `render` that shows or hides itself updates alone: its ref is not called.
      if (render) element.onVnodeUpdated = () => (setRef(), attach())
      if (!render && tagName === 'button') element.type ??= 'button'
      if (server && !render && tagName === 'textarea') element.value = textareaContent(element.value)
      const content = children?.({ state })
      const node =
        typeof render === 'function'
          ? render(element, state)
          : render
            ? cloneVNode(render, element, true)
            : h(tagName, element, content)
      return node && render && node.children == null && content
        ? h(
            node.type as string,
            { ...node.props, ref: node.ref as never },
            typeof node.type === 'string' ? content : { default: () => content },
          )
        : node
    }
  }

export const usePart = /* @__PURE__ */ makePart(fullControls)
/** `usePart` for parts that hold no value and commit with Vue's render: a Dialog's. */
export const useBarePart = /* @__PURE__ */ makePart()

export type Tags<P extends Primitive> = { readonly [K in SlotName<P>]?: string }

/** A part component with props added, or its own props typed again. */
export type WithProps<C extends abstract new () => { $props: any; $slots: any }, X> = new () => {
  $props: Omit<InstanceType<C>['$props'], keyof X> & X
  $slots: InstanceType<C>['$slots']
}

export type PartProps<P extends Primitive, K extends SlotName<P>> = Omit<
  HTMLAttributes,
  'class' | 'style'
> &
  Omit<SlotPropsOf<P, K>, 'key'> & {
    className?: string | ((state: SlotStateOf<P, K>) => string | undefined) | undefined
    style?: unknown
    render?: VNode | ((props: Props, state: SlotStateOf<P, K>) => VNode | null) | undefined
  } & (SlotPropsOf<P, K> extends { key: infer Key } ? { partKey: Key } : {})

export type PartComponent<P extends Primitive, K extends SlotName<P>, X = {}, S = {}> = new () => {
  $props: {} extends X ? PartProps<P, K> : Omit<PartProps<P, K>, keyof X> & X
  $slots: keyof S extends never ? { default?: (slot: { state: SlotStateOf<P, K> }) => VNode[] } : S
}

/**
 * What a part's component does over its life, called in its `setup`: a part with no element for a
 * while (the avatar's image) runs the primitive's api here. It may return the props and attributes
 * the part renders with in place of the component's.
 */
export type PartLife<X = {}, S = {}> = ((
  instance: AnyInstance,
  props: Props,
  attrs: Props,
  element: () => Element | undefined,
  expose?: (exposed: Record<string, unknown>) => void,
) => {
  props?: Props
  attrs?: Props
  style?: StyleApplier
  /** Called with the part's element, and `undefined` once it has none. */
  ref?: (element: Element | undefined) => void
  /** The element the part renders as, when it depends on its root's options (a link or a button). */
  tag?: () => string
  /** The part's children from its default slot (a value formatted for the slot's arguments). */
  children?: (slot: Children) => Children
  /** Renders nothing when it says so of the part's node (a title with no content). */
  hidden?: (node: VNode) => boolean
  /** Nodes that render before the part (a `<style>`). */
  before?: () => (VNode | null)[]
  /** Nodes that render after the part (a prehydration script); a stable list keeps its element. */
  after?: () => (VNode | null)[]
} | void) & {
  /** Props the part takes besides its slot's (the thumb's input). */
  props?: Record<string, unknown>
  /** The types of props the part takes in place of its slot's or besides them (a ref `initialFocus` takes). */
  readonly '~props'?: X
  /** The slots the part takes, when its default slot is not just given its state (a grid's data). */
  readonly '~slots'?: S
}

export type RootProps<P extends Primitive> = Omit<OptionsOf<PrimitiveOptions<P>>, 'renderer'>

/**
 * A renderer capability a root implements (rule 6, `primitive-form.ts`): `props` are the Vue props
 * it adds to the root, `setup` runs in the root's `setup` and returns the attributes the root's
 * part renders with and the parts that render after it (the hidden inputs).
 */
export interface RootCapability<X = {}, S = {}> {
  readonly props: Record<string, unknown>
  /** The slots the root takes, when they are not just its default slot given its state. */
  readonly '~slots'?: S
  /** The component's name in its errors, when it is not the primitive's name in Pascal case (`OTPField`). */
  readonly displayName?: string
  /** The message of a part used outside the root, when it is not the usual one. */
  readonly outside?: string
  /** Called with the part's name when it is placed outside a root: it may throw, else the part renders nothing in place of throwing the usual error. */
  readonly warnOutside?: (part: string) => void
  /** The message of a trigger used with neither a root nor a handle, when it is not the usual one. */
  readonly triggerOutside?: string
  /** The options of the instance a part outside a root reads (`standalone`): a trigger with no root. */
  readonly detached?: Props
  /** The root part's tag, read in the root's `setup`, when it depends on where the root is (a nested one). */
  readonly tag?: () => string | undefined
  /** Whether the root part binds once mounted, after its children; `'mounted'` binds while hydrating too, not in a microtask after. */
  readonly late?: boolean | 'mounted'
  /**
   * A popup root whose runtime effects wait for the parts to bind (a field the runtime checks):
   * its commit follows the binds a hydration delays, and on the server they never run.
   */
  readonly afterBinds?: boolean
  /** Options the root writes once mounted or updated, after its parts' ref callbacks (upstream's synced props). */
  readonly deferred?: readonly string[]
  readonly '~props'?: X
  /**
   * Runs in the root's `setup` before the instance exists; returns the options it adds to the
   * props', read in the options getter.
   */
  before?(props: Props, attrs: Props, changes: Props): () => Props
  setup(
    instance: AnyInstance,
    props: Props,
    attrs: Props,
    expose: (exposed: Record<string, unknown>) => void,
    sync?: () => void,
  ): {
    attrs(attrs: Props): Props
    after(): (VNode | null)[]
    /** Nodes that render before the root's part (a `<style>`). */
    start?(): (VNode | null)[]
    /** Nodes the root's part renders after its default slot's. */
    end?(): VNode[]
    /** The root's children from its default slot (a provider component around them). */
    wrap?(children: ((slot: any) => VNode[]) | undefined): (slot: any) => VNode[]
    /** The root part's element, when the capability needs it (a native control). */
    element?(element: Element | undefined): void
    /** The props the root's part reads, when the capability adds slot props the author gives as attributes. */
    props?(props: Props): Props
    /** Applies the root part's inline style to its element itself (`createStyleApplier`). */
    style?: StyleApplier
    /** Renders a root with no element of its own: its default slot, given what the capability passes. */
    slot?(children: ((slot: any) => VNode[]) | undefined): VNode[] | undefined
  }
}

type Lives<P extends Primitive> = { readonly [K in SlotName<P>]?: PartLife<any> }
type ExtraOf<L, K> = K extends keyof L ? (L[K] extends PartLife<infer E> | undefined ? E : {}) : {}
type SlotsOf<L, K> = K extends keyof L
  ? L[K] extends PartLife<any, infer S> | undefined
    ? S
    : {}
  : {}

export type Parts<P extends Primitive, T, X = {}, L = {}, S = {}> = {
  Root: 'root' extends keyof T & SlotName<P>
    ? PartComponent<P, 'root' & SlotName<P>, Omit<RootProps<P>, keyof X> & X, S>
    : new () => {
        $props: Omit<RootProps<P>, keyof X> & X
        $slots: keyof S extends never ? { default?: () => VNode[] } : S
      }
} & {
  [K in keyof T & SlotName<P> as K extends 'root' ? never : Capitalize<K>]: PartComponent<
    P,
    K,
    ExtraOf<L, K>,
    SlotsOf<L, K>
  >
}

/**
 * The parts of a primitive (02 · Generic renderers): `Root`, which makes the instance and renders
 * the `root` slot when `tags` has one, and one part per other slot of `tags`, rendered as that
 * tag unless `render` says otherwise. Props are declared from the descriptors.
 */
export const partsOf = (use: typeof useBarePart) =>
  function createParts<
    P extends Primitive,
    const T extends Tags<P>,
    X = {},
    const L extends Lives<P> = {},
    S = {},
  >(
    primitive: P,
    tags: T,
    capability?: RootCapability<X, S>,
    lives?: L & Lives<P>,
    standalone: boolean | readonly string[] = false,
  ): Parts<P, T, X, L, S> {
    const Key = instanceKey(primitive)
    const tagOf = tags as Record<string, string>
    const slotProps = (slot: string) => {
      const props: Record<string, unknown> = { ...COMMON }
      for (const [name, descriptor] of Object.entries(primitive.slots[slot].props)) {
        if (INTERNAL_OPTIONS.has(name) || descriptor.internal) continue
        props[name === 'key' ? 'partKey' : name] = { ...declare(descriptor), default: undefined }
      }
      return props
    }
    const parts: Record<string, unknown> = {}
    // What a part reads outside a root when `standalone`: an instance nothing writes.
    let outside: AnyInstance | undefined
    const named = (slot: string) =>
      defineComponent({
        name: `${capitalize(primitive.name)}${capitalize(slot)}`,
        inheritAttrs: false,
        props: {
          ...slotProps(slot),
          ...(lives as Record<string, PartLife> | undefined)?.[slot]?.props,
        } as never,
        setup(props: UsePartProps, { attrs, slots, expose }) {
          const instance =
            inject<AnyInstance | null>(Key, null) ??
            (standalone === true || (standalone && standalone.includes(slot))
              ? (outside ??= detachedInstance(primitive, capability?.detached))
              : null)
          if (!instance && capability?.warnOutside) {
            capability.warnOutside(capitalize(slot))
            return () => null
          }
          if (!instance) {
            const name = capability?.displayName ?? pascal(primitive.name)
            if (capability?.outside) throw new Error(capability.outside)
            throw new Error(
              `Base UI: ${name}RootContext is missing. ${name} parts must be placed within <${name}.Root>.`,
            )
          }
          // A part with a life binds once mounted: a function ref binds while Vue hydrates the next sibling.
          const made = (lives as Record<string, PartLife> | undefined)?.[slot]
          let target: Element | undefined
          let life: ReturnType<PartLife>
          const part = use(
            instance,
            slot,
            () => life?.tag?.() ?? tagOf[slot],
            (element) => {
              target = element
              life?.style?.reset()
              life?.ref?.(element)
            },
            Boolean(made),
            () => life?.style,
          )
          life = made?.(instance, props, attrs, () => target, expose)
          return () => {
            const node = part(
              life?.props ?? props,
              life?.attrs ?? attrs,
              life?.children
                ? life.children(slots.default as Children)
                : (slots.default as Children),
            )
            if (!node || life?.hidden?.(node)) return null
            const before = life?.before?.()
            const after = life?.after?.()
            return before || after ? [...(before ?? []), node, ...(after ?? [])] : node
          }
        },
      })
    parts.Root = rootOf(
      primitive,
      capability,
      'root' in tags
        ? {
            props: tagOf.root ? slotProps('root') : {},
            part: (instance, onElement, late, applier) =>
              use(instance, 'root', capability?.tag?.() ?? tagOf.root, onElement, late, applier),
          }
        : undefined,
    )
    for (const slot of Object.keys(tags)) {
      if (slot !== 'root') {
        parts[capitalize(slot)] = named(slot)
      }
    }
    return parts as never
  }

export const createParts = /* @__PURE__ */ partsOf(usePart)
export const createBareParts = /* @__PURE__ */ partsOf(useBarePart)

/** The root of a slotless primitive (a provider), with no part code in its bundle. */
export const createProvider = <P extends Primitive>(primitive: P): Parts<P, {}>['Root'] =>
  rootOf(primitive) as never

function rootOf(
  primitive: Primitive,
  capability?: RootCapability<any, any>,
  rootPart?: {
    props: Record<string, unknown>
    part: (
      instance: AnyInstance,
      onElement: (element: Element | undefined) => void,
      late?: RootCapability<any, any>['late'],
      applier?: () => StyleApplier | undefined,
    ) => ReturnType<typeof usePart>
  },
) {
  const Key = instanceKey(primitive)
  const options = optionProps(primitive.options)
  const optionKeys = Object.keys(options)
  const controlled = Object.keys(primitive.options).filter(
    (key) => primitive.options[key].controlled,
  )
  const elements = optionKeys.filter((key) => primitive.options[key]?.kind === 'element')
  return defineComponent({
    name: `${capitalize(primitive.name)}Root`,
    inheritAttrs: false,
    props: {
      ...rootPart?.props,
      ...options,
      ...capability?.props,
    } as never,
    setup(props: Props, { attrs, slots, expose }) {
      // `v-model:key` is `onUpdate:key`, called with the change the `onKeyChange` prop saw first.
      const changes: Props = {}
      const emitted = new Set<string>()
      // Vue's `emit` runs an `Once` listener (`@checked-change.once`) the first time only.
      const once = (name: string, args: unknown[]) => {
        if (attrs[name] && !emitted.has(name)) {
          emitted.add(name)
          callAll(attrs[name], args)
        }
      }
      for (const key of controlled) {
        const handler = `on${capitalize(key)}Change`
        changes[handler] = (value: unknown, details: { isCanceled?: boolean } | undefined) => {
          callAll(props[handler], [value, details])
          once(`${handler}Once`, [value, details])
          if (!details?.isCanceled) {
            callAll(attrs[`onUpdate:${key}`], [value])
            once(`onUpdate:${key}Once`, [value])
          }
        }
      }
      const extra = capability?.before?.(props, attrs, changes)
      const deferred = capability?.deferred
      const synced: Props = {}
      const collect = () => {
        const collected: Props = {}
        for (const key of optionKeys) {
          collected[key] = elements.includes(key) ? resolveElementTarget(props[key]) : props[key]
        }
        return Object.assign(collected, changes, extra?.())
      }
      const read = () => {
        const collected = collect()
        for (const key of deferred ?? []) {
          if (!(key in synced)) synced[key] = collected[key]
          collected[key] = synced[key]
        }
        return collected as never
      }
      const instance = usePrimitive(primitive, read)
      if (deferred) {
        const write = () => {
          const fresh = collect()
          let changed = false
          for (const key of deferred) {
            if (!Object.is(fresh[key], synced[key])) {
              synced[key] = fresh[key]
              changed = true
            }
          }
          if (changed) instance.update(read())
        }
        onMounted(write)
        onUpdated(write)
      }
      provide(Key, instance)
      const part = rootPart?.part(
        instance,
        (element) => control?.element?.(element),
        capability?.late,
        () => control?.style,
      )
      // After the root part's bind; while hydrating, after the binds a microtask delays.
      const [hydrating, commit] = [isHydrating(), () => instance.commit()]
      onMounted(() => (hydrating ? void Promise.resolve().then(commit) : commit()))
      onUpdated(commit)
      const control = capability?.setup(instance, props, attrs, expose, () =>
        instance.update(read()),
      )
      return () => {
        let rest = attrs
        if (controlled.length) {
          rest = { ...attrs }
          for (const key of controlled) {
            delete rest[`onUpdate:${key}`]
            delete rest[`onUpdate:${key}Once`]
            delete rest[`on${capitalize(key)}ChangeOnce`]
          }
        }
        if (control) rest = control.attrs(rest)
        const content = control?.wrap
          ? control.wrap(slots.default as Children)
          : (slots.default as Children)
        const children = control?.end
          ? ({ state }: { state: any }) => [...(content?.({ state }) ?? []), ...control.end!()]
          : content
        const node = part
          ? part(control?.props ? control.props(props) : props, rest, children)
          : control?.slot
            ? control.slot(slots.default as Children)
            : slots.default?.()
        const before = control?.start?.()
        const after = control?.after()
        return before?.length || after?.length ? [...(before ?? []), node, ...(after ?? [])] : node
      }
    },
  })
}
