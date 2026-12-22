/**
 * The generic Svelte renderer (02 · Generic renderers, Svelte): renders any primitive's slots as
 * parts. It imports core, dom and Svelte only, never a component.
 */
import { BROWSER } from 'esm-env'
import { flushSync, getContext, setContext, untrack } from 'svelte'
import type { Snippet } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import type { ClassValue, HTMLAttributes } from 'svelte/elements'
import { createSubscriber } from 'svelte/reactivity'
import { createInstance } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Instance,
  OptionsOf,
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
import { bindPart, holdHandler, isDefaultValue } from '@hamur/ui-dom/primitive/index'
import type { Unbind } from '@hamur/ui-dom/primitive/index'
import { listenAfterDelegated, listenDeferred } from '@hamur/ui-dom/popups/event'
import { listenAfterInside, styleCommit } from './elementProps.svelte'
import { styleToText } from './render'
import { NOTHING, isOutside } from './outside'

type Props = Record<string | symbol, any>

export type RenderProps = Props & { children?: Snippet | undefined }

export interface PartProps<State = unknown> extends Omit<
  HTMLAttributes<HTMLElement>,
  'class' | 'style' | 'children'
> {
  render?: Snippet<[props: RenderProps, state: State]> | undefined
  ref?: HTMLElement | null | undefined
  class?: ClassValue | ((state: State) => ClassValue) | undefined
  style?:
    | string
    | Record<string, unknown>
    | ((state: State) => string | Record<string, unknown> | undefined)
    | undefined
  children?: Snippet | undefined
  /** ARIA 1.3's `aria-description`, which Svelte's element types do not list yet. */
  'aria-description'?: string | undefined | null
}

export type PartPropsOf<P extends Primitive, K extends SlotName<P>> = Omit<
  PartProps<SlotStateOf<P, K>>,
  keyof SlotPropsOf<P, K>
> &
  SlotPropsOf<P, K>

export type RootProps<P extends Primitive, K extends SlotName<P> = never> = OptionsOf<
  PrimitiveOptions<P>
> &
  Omit<PartProps<[K] extends [never] ? unknown : SlotStateOf<P, K>>, keyof PrimitiveOptions<P>>

export interface PartModel {
  readonly present: boolean
  readonly gated: boolean
  readonly state: unknown
  readonly props: Props & { children?: Snippet | undefined }
  readonly render: Snippet<[props: RenderProps, state: any]> | undefined
}

const PRESS_TYPES = ['click', 'keydown', 'keyup']
// The author's spelling of an attribute a slot writes, which wins as the lower-case one does.
const CAMEL = ['tabIndex', 'autoComplete', 'autoCorrect', 'autoCapitalize', 'spellCheck']
const ALIASES = new Map(CAMEL.map((name) => [name.toLowerCase(), name]))
// Attributes the slots write as `''` (present) or `undefined`, which the element takes as properties.
const BOOLEAN = new Set(['checked', 'disabled', 'required', 'readonly', 'hidden', 'inert', 'open'])
export const attach = createAttachmentKey()
const styleKey = createAttachmentKey()
const roots = new WeakMap<AnyInstance, string>()
const contextKey = (name: string) => `base-ui:${name}`

const eager = new WeakMap<
  AnyInstance,
  { on: 'change' | 'event'; parts: Set<{ write(): void; commit(): void }>; before?: () => void }
>()
/**
 * The parts of `instance` hear of a commit (`watchProps`) as soon as what they read changes
 * (`'change'`) or an event one of them handled ended (`'event'`), not after Svelte patched the DOM:
 * the next event of the same task steps from the new state, as it does after React's `flushSync`.
 */
export const commitEagerly = (instance: AnyInstance, on: 'change' | 'event' = 'change') =>
  void eager.set(instance, { on, parts: new Set() })
export const beforeEagerCommit = (instance: AnyInstance, before: () => void) => {
  const soon = eager.get(instance)
  if (soon) soon.before = before
}

const componentNames = new Map<string, string>()
export const nameComponent = (id: string, name: string) => void componentNames.set(id, name)

const isTextControl = (element: Element): element is HTMLInputElement | HTMLTextAreaElement =>
  element.tagName === 'TEXTAREA' ||
  (element.tagName === 'INPUT' &&
    !/^(checkbox|radio|file|hidden)$/.test((element as HTMLInputElement).type))

const read = (cell: ReactiveCell<unknown>, tracker: Tracker | undefined) =>
  tracker ? tracker.read(cell) : cell.get()

/**
 * Makes a root's instance (rule 8) from the options it renders, a getter so a prop change writes
 * them, and keeps it while the root is mounted. `id` is the root's `$props.id()`.
 */
export function usePrimitive<P extends Primitive>(
  primitive: P,
  options: () => OptionsOf<PrimitiveOptions<P>>,
  id: string,
): Instance<P> {
  const host: PrimitiveHost = { env: BROWSER ? 'browser' : 'server' }
  const instance = createInstance(primitive, { host, options: untrack(options) })
  roots.set(instance, id)
  // A reference to a part that renders later (a label's `for`) is named from the first render.
  const popup = 'popup' in (primitive.capabilities as object)
  for (const target of targetsOf(primitive)) {
    // A popup names only its popup beforehand: its title and description may not be rendered.
    if (popup && target !== 'popup') continue
    const slot = primitive.slots[target] as SlotRecord
    const view = instance.view(undefined)
    if (
      !('key' in slot.props) &&
      slot.present.every((present) => present(view.state, view.options, {}))
    ) {
      instance.part(target as never).register(`${id}-${target}`)
    }
  }
  $effect.pre(() => instance.update(options()))
  // Untracked: only an unmount destroys the instance, whose api a destroy disposes for good.
  $effect(() => {
    untrack(() => (instance.keep(), instance.hydrated()))
    return () => instance.destroy()
  })
  $effect(() => void (options(), untrack(() => instance.commit())))
  return instance
}

/** An instance with no root, which a detached part renders with until a root attaches. */
export function detachedInstance<P extends Primitive>(primitive: P): Instance<P> {
  const host: PrimitiveHost = { env: BROWSER ? 'browser' : 'server' }
  const instance = createInstance(primitive, { host, options: {} as never })
  roots.set(instance, 'detached')
  return instance
}

export const useInstance = (name: string) =>
  getContext<AnyInstance | undefined>(contextKey(name)) ?? null

/**
 * A value of the instance's state, read where it is used (a template or a `$derived`): the reader
 * runs again when the value changes. `select` reads the state it is given.
 */
export function useSelect<T>(
  instance: AnyInstance,
  select: (state: any, options: any) => T,
): { readonly value: T } {
  const subscribe = createSubscriber((update) => {
    let last: { value: T } | undefined
    return instance.watch((tracker) => {
      const view = instance.view(tracker)
      // Notified inside whichever effect changed the instance: a prop the selector reads must not become that effect's.
      const value = untrack(() => select(view.state, view.options))
      const before = last
      last = { value }
      if (before && !Object.is(before.value, value)) update()
    })
  })
  return {
    get value() {
      subscribe()
      const view = instance.view(undefined)
      return select(view.state, view.options)
    },
  }
}

export const familyOf = (primitive: Primitive) =>
  (primitive.capabilities as { popup?: { nest?: string } }).popup?.nest ?? primitive.name

export function provideInstance(instance: AnyInstance, name = familyOf(instance.primitive)) {
  setContext(contextKey(name), instance)
}

const typeLists = new WeakMap<SlotRecord, string[]>()
function typesOf(slot: SlotRecord) {
  let types = typeLists.get(slot)
  if (!types) {
    types = [...new Set([...Object.keys(slot.on), ...(slot.press.length ? PRESS_TYPES : [])])]
    typeLists.set(slot, types)
  }
  return types
}

const targetSets = new WeakMap<Primitive, Set<string>>()
function targetsOf(primitive: Primitive) {
  let targets = targetSets.get(primitive)
  if (!targets) {
    targets = new Set()
    for (const slot of Object.values<SlotRecord>(primitive.slots)) {
      for (const entry of Object.values(slot.attrs)) {
        if (typeof entry === 'object' && entry !== null && '~ref' in entry) {
          for (const target of entry['~refs'] ?? [entry['~ref']]) targets.add(target)
        }
      }
    }
    targetSets.set(primitive, targets)
  }
  return targets
}

const capabilitySets = new WeakMap<Primitive, Set<string>>()
function capabilitySlots(primitive: Primitive) {
  let slots = capabilitySets.get(primitive)
  if (!slots) {
    slots = new Set()
    for (const capability of Object.values(primitive.capabilities)) {
      for (const name of (capability.slots as string[] | undefined) ?? []) slots.add(name)
    }
    capabilitySets.set(primitive, slots)
  }
  return slots
}

export function memo<T>(compute: () => T) {
  const value = $derived(compute())
  return () => value
}

const same = (a?: Record<string, unknown>, b?: Record<string, unknown>) =>
  !!a &&
  !!b &&
  Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every((field) => Object.is(a[field], b[field]))

const resolve = (value: unknown, state: unknown) =>
  typeof value === 'function' ? value(state) : value

/**
 * The author's props with `onClick`-style handlers under Svelte's spelling (`onclick`, and
 * `onclickcapture` for `onClickCapture`), which a part's `Element` accepted before. Two spellings
 * of one event both run, the lower-case one first. The props themselves when there is none.
 */
export function normalizeProps(own: Props): Props {
  let out: Props | undefined
  for (const key of Reflect.ownKeys(own)) {
    if (typeof key !== 'string' || key.charCodeAt(2) < 65 || key.charCodeAt(2) > 90) continue
    if (!key.startsWith('on')) continue
    if (!out) {
      out = {}
      for (const copied of Reflect.ownKeys(own)) out[copied] = own[copied]
    }
    const name = key.replace(/^onDoubleClick/, 'onDblclick').toLowerCase()
    const handler = own[key]
    delete out[key]
    const other = out[name]
    out[name] =
      typeof other === 'function' && typeof handler === 'function'
        ? function (this: unknown, ...args: unknown[]) {
            other.apply(this, args)
            handler.apply(this, args)
          }
        : (other ?? handler)
  }
  return out ?? own
}

export interface PartOptions {
  presence?: boolean | undefined
  raw?: boolean | undefined
  ref?: ((element: HTMLElement | null) => void) | undefined
  instance?: (() => AnyInstance) | undefined
  track?: (() => unknown) | undefined
  props?: (() => Props) | undefined
  attach?: ((element: HTMLElement, instance: AnyInstance) => (() => void) | void) | undefined
}

/**
 * A part of the root `name` provided: `slotProps` are the slot's own props (a keyed slot's `key`,
 * read once), `rest` everything else the part was given. The slot's attributes win over `rest`,
 * except `id`; the user's handlers for the slot's events go to the binding runtime, which runs
 * them first with the native event.
 */
export function usePart(
  name: string,
  slot: string,
  slotProps: () => Props,
  restProps: () => Props,
  options: PartOptions = {},
): PartModel {
  const rest = memo(() => normalizeProps(restProps()))
  const initial = options.instance?.() ?? getContext<AnyInstance | undefined>(contextKey(name))
  if (!initial) {
    if (isOutside(name, slot)) return NOTHING
    const component =
      componentNames.get(name) ??
      name.replace(/(^|[-_ ])(\w)/g, (_, __, letter: string) => letter.toUpperCase())
    throw new Error(
      `Base UI: ${component}RootContext is missing. ` +
        `${component} parts must be placed within <${component}.Root>.`,
    )
  }
  const record = initial.primitive.slots[slot] as SlotRecord
  const key = $derived(slotProps().key)
  const firstKey = untrack(() => key)
  const current = options.instance ? memo(options.instance) : () => initial
  const fixed = !('key' in record.props || options.instance) && initial.part(slot as never, {})
  const handle = () => fixed || current().part(slot as never, { key })
  const types = typesOf(record)
  const native = (initial.primitive.capabilities as { fieldControl?: { nativeValue?: unknown } })
    .fieldControl?.nativeValue
  const pressable = record.press.length > 0
  const generated = targetsOf(initial.primitive).has(slot)
    ? `${roots.get(initial)}-${slot}${firstKey === undefined ? '' : `-${String(firstKey)}`}`
    : undefined

  let reads: unknown[] = []
  let evaluating = false
  let notify: (() => void) | undefined
  let stop: (() => void) | undefined
  const watch = () => {
    stop?.()
    stop = current().watch((tracker) => {
      for (let index = 0; index < reads.length; index += 2) {
        if (!Object.is(read(reads[index] as ReactiveCell<unknown>, tracker), reads[index + 1])) {
          // A change found while the part evaluates cannot write the subscriber's version there.
          if (evaluating) queueMicrotask(() => notify?.())
          else {
            // A DOM event raised while another part's derived runs (a reorder moving focus) cannot write there.
            try {
              notify?.()
            } catch {
              queueMicrotask(() => notify?.())
            }
            if (eager.get(current())?.on === 'change') {
              writeShown()
              commitNow()
            }
          }
          return
        }
      }
    })
  }
  const subscribe = createSubscriber((update) => {
    notify = update
    watch()
    return () => {
      stop?.()
      stop = notify = undefined
    }
  })

  const seen = $derived.by((): PartResult<unknown> => {
    subscribe()
    const props = slotProps()
    const next: unknown[] = []
    const tracker: Tracker = {
      read<T>(cell: ReactiveCell<T>) {
        const value = cell.get()
        next.push(cell, value)
        return value
      },
    }
    evaluating = true
    try {
      const result = handle().evaluate(props, tracker)
      reads = next
      if (stop) watch()
      return result
    } finally {
      evaluating = false
    }
  })

  // The state object a render prop or a class function receives stays the same while no field changes.
  let lastState: Record<string, unknown> | undefined
  const viewState = $derived.by(() => {
    const next = seen.state as Record<string, unknown> | undefined
    return same(next, lastState) ? lastState : (lastState = next)
  })

  const present = $derived(seen.present)
  const id = $derived(rest().id ?? seen.attrs.id ?? generated)
  if (generated) {
    // svelte-ignore state_referenced_locally
    if (!BROWSER && present) handle().register(id as string | undefined)
    $effect.pre(() => (present ? handle().register(id as string | undefined) : undefined))
  }

  const bound = () => {
    const own = rest()
    const props: Props = { ...slotProps() }
    for (const type of types) props[`on${type}`] = own[`on${type}`]
    return props
  }
  let unbind: Unbind | undefined
  const commits = Boolean((initial.primitive.capabilities as { popup?: unknown }).popup)
  // A text control whose `value` the primitive shows (not a default) takes it back at once and after
  // the part's own `input` handling, so a character the state refused does not stay (React's
  // controlled input); its `change` is the `input` the part already heard.
  const textual = !options.raw && types.includes('input') && record.names.includes('value')
  let boundElement: Element | undefined
  const writeShown = () => {
    if (!(textual && boundElement && isTextControl(boundElement)) || isDefaultValue(current()))
      return
    const next = handle().evaluate(untrack(slotProps), undefined).attrs.value as unknown
    if (next !== undefined && boundElement.value !== String(next)) boundElement.value = String(next)
  }
  const commitNow = () => untrack(() => unbind?.update(bound()))
  const eagerPart = { write: () => writeShown(), commit: commitNow }
  const settled = () => {
    const soon = eager.get(current())
    if (soon?.on !== 'event') return
    const parts = [...soon.parts]
    // The shown values reach the elements before any part commits (a commit may select a text).
    for (const part of parts) part.write()
    soon.before?.()
    for (const part of parts) part.commit()
  }
  const listenText = (target: Element, type: string, listener: (event: Event) => void) => {
    const after = listenAfterInside(initial, slot, roving, target, type, listener)
    if (after) return after
    if (textual && isTextControl(target) && type === 'change') return () => {}
    const onEvent = (event: Event) => {
      listener(event)
      if (type === 'input' && textual && isTextControl(target)) {
        flushSync()
        writeShown()
      }
      settled()
    }
    return listenDeferred(target, type, () => $effect.tracking(), onEvent)
  }
  // The binding to an instance and the element's ref: `bind` is the part's attachment.
  const bindOn = (target: AnyInstance, element: Element) => {
    boundElement = element
    unbind = bindPart(target, slot, element, untrack(bound), {
      presence: options.presence ?? !capabilitySlots(target.primitive).has(slot),
      listen: slot === 'popup' ? listenAfterDelegated : listenText,
    })
    if (!commits && unbind.watching) {
      // `watchProps` listeners run after each later evaluation, once the DOM is patched.
      let last = untrack(() => seen)
      $effect(() => {
        if (seen !== last) {
          last = seen
          styleSync.commit(untrack(bound), () => props)
        }
      })
    }
    const extra = options.attach?.(element as HTMLElement, target)
    const soon = eager.get(target)
    soon?.parts.add(eagerPart)
    return () => {
      soon?.parts.delete(eagerPart)
      extra?.()
      unbind?.()
      unbind = undefined
    }
  }
  // A roving group binds after its items, as a layout effect does: its list starts with all of them.
  const roving = BROWSER && 'focusin' in record.on && 'roving' in (initial.api as unknown as object)
  let element = $state.raw<Element | null>(null)
  const bind =
    options.instance || roving
      ? // A part of a changing instance binds again in one effect, so a root that attaches finds
        // the triggers still registered where they were until they register in it.
        (node: Element) => {
          element = node
          options.ref?.(node as HTMLElement)
          return () => {
            element = null
            options.ref?.(null)
          }
        }
      : (node: Element) => {
          // The binding is made again when the key changes (an OTP input's index).
          void key
          // A binding and a ref read their group's state and the props (a radio's registry, `inputRef`):
          // the attachment must not run again for them.
          // The author's ref is set first: a bind measures what it sets (a Drawer's heights).
          const release = untrack(() => {
            options.ref?.(node as HTMLElement)
            const released = bindOn(initial, node)
            // The attribute only acts while the page loads: a part mounted later is focused here.
            const own = rest()
            const autofocus = own.autofocus ?? own.autoFocus
            if (autofocus !== undefined && autofocus !== false) (node as HTMLElement).focus()
            return released
          })
          return () => {
            release()
            untrack(() => options.ref?.(null))
          }
        }
  if (options.instance || roving) {
    $effect(() => {
      const node = element
      // A roving group's tab stop reaches the DOM before a popup's initial focus reads it.
      if (roving) queueMicrotask(flushSync)
      return node ? bindOn(current(), node) : undefined
    })
  }
  // A popup's runtime keeps its effects until its parts have rendered, as React's commit does:
  // `update` tells it, after the DOM follows the state the part read.
  $effect(() => {
    if (commits) void seen
    options.track?.()
    styleSync.commit(bound(), () => props)
  })

  let composedOf: typeof bind | undefined
  let composed: typeof bind
  let styled = false
  const styleSync = styleCommit((next: Props) => unbind?.update(next))
  let created: { style: string | undefined } | undefined
  // The slot's attributes, the same object while none changed: a part whose evaluation wrote the
  // values it had (an item's tabindex when the menu opens) does not render again.
  let lastAttrs: Record<string, unknown> | undefined
  const attrs = $derived.by(() => {
    const next = seen.attrs as Record<string, unknown>
    // A `render` function is called for every evaluation, as React calls it for every render.
    if (typeof rest().render === 'function') return next
    return same(next, lastAttrs) ? lastAttrs! : (lastAttrs = next)
  })
  const props = $derived.by(() => {
    const own = rest()
    const state = viewState
    const out: Props = {}
    for (const prop of Reflect.ownKeys(own)) {
      if (
        prop !== 'render' &&
        prop !== 'class' &&
        prop !== 'className' &&
        prop !== 'style' &&
        !(typeof prop === 'string' && prop.startsWith('on') && types.includes(prop.slice(2)))
      ) {
        const handler = own[prop]
        out[prop] =
          pressable &&
          typeof prop === 'string' &&
          typeof handler === 'function' &&
          prop.startsWith('on')
            ? holdHandler(handler, prop.slice(2), state)
            : handler
      }
    }
    // The author's attribute wins over the slot's, as upstream's merge did; descriptions join.
    for (const attribute of record.names) {
      if (attribute === 'style' || attribute === 'class') continue
      let value: unknown = attrs[attribute]
      if (BOOLEAN.has(attribute)) value = value === '' || (attribute === 'checked' ? false : value)
      // An attribute the slot does not write stays out, so a `render` element keeps its own.
      if (value === undefined) continue
      // An author's `aria-hidden={undefined}` removes the slot's, as upstream's merge did.
      const authored =
        own[attribute] !== undefined || own[ALIASES.get(attribute) ?? attribute] !== undefined
      if (!authored && !(attribute === 'aria-hidden' && attribute in own)) {
        // An uncontrolled `value` is the element's default, which a later change must not write over typed text.
        out[
          attribute === 'value' && native && isDefaultValue(current()) ? 'defaultValue' : attribute
        ] = value
        // A hidden input's `value` attribute is the base of the browser's step validation.
        if (BROWSER && attribute === 'value' && capabilitySlots(current().primitive).has(slot)) {
          out.defaultValue = value
        }
      } else if (attribute === 'aria-describedby' && value)
        out[attribute] = `${own[attribute]} ${value}`
    }
    if (id !== undefined) out.id = id
    const className = resolve(own.class, state)
    out.class = own.className ? [className, own.className] : className
    const style = styleToText(resolve(own.style, state)) as string | undefined
    const slotStyle = attrs.style as string | undefined
    const text = slotStyle && style ? `${slotStyle};${style}` : (style ?? slotStyle)
    if (!BROWSER) out.style = text || undefined
    else {
      // A popup is inserted with its first style, as React's; the spread never writes another.
      if (commits) out.style = (created ??= { style: text || undefined }).style
      if (text || styled) {
        // Svelte writes a changed `style` as a whole, which drops what the binding wrote on the element.
        styled = true
        out[styleKey] = styleSync.attach(text)
      }
    }
    if (options.props) Object.assign(out, options.props())
    // A part rendered through another part's `render` gets that part's binding in its props.
    const outer = own[attach] as typeof bind | undefined
    // One function per outer binding: a new one would bind the part again at each evaluation.
    if (outer && composedOf !== outer) {
      composedOf = outer
      composed = (node: Element) => {
        const [releaseOuter, release] = [outer(node), bind(node)]
        return () => (release(), releaseOuter())
      }
    }
    out[attach] = outer ? composed : bind
    return out
  })

  return {
    gated: record.present.length > 0,
    get present() {
      return seen.present
    },
    get state() {
      return viewState
    },
    get props() {
      return props
    },
    get render() {
      return rest().render as PartModel['render']
    },
  }
}
