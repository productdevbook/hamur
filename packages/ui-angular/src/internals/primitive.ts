/**
 * The generic Angular renderer (02 · Generic renderers, Angular): renders any primitive's slots on
 * the consumer's elements through the directives `scripts/ui/gen-parts.ts` generates. It imports
 * core, dom, Angular and the adapter's id and presence internals, never a component.
 *
 * The kernel's notification never writes a signal itself: the bridge raises a version from a
 * microtask, so a notification from a timer, an observer or Angular's own evaluation (NG0600)
 * cannot throw. `class` and `style` are written with `classList` and `style.setProperty`, only the
 * entries the part added, so the consumer's own `class`, `[class]`, `id` and attributes stay.
 */
import {
  ApplicationRef,
  DestroyRef,
  ElementRef,
  InjectionToken,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { Provider, Signal, WritableSignal } from '@angular/core'
import { parseStyleText } from '@hamur/ui-core'
import { changeKey, createInstance, defaultKey } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive, SlotRecord, Tracker } from '@hamur/ui-core/primitive/index'
import type { ReactiveCell } from '@hamur/ui-core/controllable-state'
import {
  createBoundAttributes,
  joinIds,
  registerAddedStyle,
  keepAuthoredStyles,
  readAuthoredAttributes,
  targetsOf,
} from '@hamur/ui-dom/primitive/attributes'
import { bindPart, isHeld } from '@hamur/ui-dom/primitive/index'
import type { BindOptions, Unbind } from '@hamur/ui-dom/primitive/index'
import { createAppliedProps, toCssName, toCssValue, writeClasses } from './applyProps'
import { forgetExternalAttributes } from './hostProps'
import { plainPart } from './plainPart'
import { useDisabledGuard } from './disabledGuard'
import { createRootId } from './ids'
import { useHostPresence } from './presence'
import { injectRenderBegin } from './renderBegin'
import type { injectFormControl } from './primitiveForm'
import { SSR_STATE } from './ssr'

type Props = Record<string, unknown>

export interface Root {
  readonly primitive: Primitive
  readonly id: string
  readonly server: boolean
  options: Signal<Props> | undefined
  instance: AnyInstance | undefined
  /** The options the instance has: inputs bound after it was made reach it from a read. */
  synced?: unknown
  readonly gone: Set<string>
  /** Raised when the Field link writes the control's state: a part read before it reads again. */
  readonly revision: WritableSignal<number>
  /** Registers the Field's control with the value now (a form submitted from an event reads it). */
  syncField?: () => void
}

export interface PartRef {
  readonly attrs: Signal<Record<string, string | undefined>>
  readonly id: Signal<string | undefined>
  readonly state: Signal<any>
  inputElement(): HTMLInputElement | null
  /** The value of an owned attribute: the author's `[attr.name]` binding when there is one, else the part's. */
  attr(name: string): string | undefined
}

/** What a popup primitive's capability says of it: `tree: false` has no floating node, `nest` names its family. */
export const popupCapability = (primitive: Primitive): Record<string, any> =>
  (primitive.capabilities as Record<string, any>).popup ?? {}

const tokens = new Map<unknown, InjectionToken<Root>>()
/** The root token: one per family (`nest`), else per base primitive (`withBehavior`'s `~base`). */
export function tokenOf(primitive: Primitive) {
  const key =
    popupCapability(primitive).nest ?? (primitive as { '~base'?: Primitive })['~base'] ?? primitive
  let token = tokens.get(key)
  if (!token) {
    token = new InjectionToken<Root>(`BaseUiPrimitive:${primitive.name}`)
    tokens.set(key, token)
  }
  return token
}

export function createRoot(primitive: Primitive, id = createRootId(primitive)): Root {
  return {
    primitive,
    id,
    server: inject(PLATFORM_ID) === 'server',
    options: undefined,
    instance: undefined,
    gone: new Set(),
    revision: signal(0),
  }
}

export function providePrimitive(primitive: Primitive): Provider {
  return { provide: tokenOf(primitive), useFactory: () => createRoot(primitive) }
}

/** The id of a part the author gave none: the same in the server's HTML and the client's. */
export const generatedId = (root: Root, slot: string, key: unknown) =>
  `${root.id}-${slot}${key === undefined ? '' : `-${String(key)}`}`

export function instanceOf(root: Root) {
  const options = untracked(() => root.options?.())
  if (options && root.instance && root.synced !== options)
    root.instance.update((root.synced = options) as never)
  root.synced = options
  return (root.instance ??= createInstance(root.primitive, {
    host: {
      env: root.server ? 'server' : 'browser',
      // A popup names only the parts that registered (no Title, no `aria-labelledby`).
      id:
        'popup' in root.primitive.capabilities
          ? undefined
          : (slot, key) => (root.gone.has(slot) ? undefined : generatedId(root, slot, key)),
    },
    options: options as never,
  }))
}

export function injectPrimitive(primitive: Primitive): AnyInstance {
  return instanceOf(inject(tokenOf(primitive)))
}

const capitalize = (key: string) => key.charAt(0).toUpperCase() + key.slice(1)

export const pascal = (name: string) => name.split('-').map(capitalize).join('')

/**
 * What the consumer wrote statically on the element (read once, while hydrating from the server's
 * record): it wins over the part's own attribute of that name, like an author's prop, and
 * `aria-describedby` joins both. The attribute that matched the directive and the ones named like
 * an input are removed, as upstream renders neither.
 */
function authoredAttributes(
  element: HTMLElement,
  owned: readonly string[],
  selectors: readonly string[],
  bound: readonly string[],
) {
  const ssr = inject(SSR_STATE)
  const { template, added } = registerAddedStyle(ssr, element, createAppliedProps)
  const names = [...new Set([...template.names, ...selectors])]
  const own = new Set(owned.map((key) => key.toLowerCase()))
  const authored = readAuthoredAttributes(
    element,
    names,
    selectors,
    own,
    bound,
    untracked(ssr.hydrating),
    (name) => forgetExternalAttributes(element, [name]),
  )
  return { authored, template, added }
}

/** A slot a capability renders on its own (Presence's): bound without the kernel's enter and exit. */
const capabilitySlot = (primitive: Primitive, slot: string | null, alone = false) =>
  slot !== null &&
  !(alone && 'root' in primitive.slots) &&
  Object.values(primitive.capabilities).some((entry) =>
    ((entry as { slots?: string[] }).slots ?? []).includes(slot),
  )

const outputOf = (key: string) => `${key.charAt(2).toLowerCase()}${key.slice(3)}`

type Output = { emit(value: unknown): void }
type Inputs = Record<string, (() => unknown) | Output | undefined>

// The keys a hook gives are not read from the members, which may be the Root's signals of the name.
/** The root's options from its inputs; a change callback is its output, run before the write. */
function rootOptions(primitive: Primitive, owner: Inputs, given: Props | undefined): Props {
  const options: Props = {}
  for (const [key, descriptor] of Object.entries(primitive.options)) {
    if (descriptor.kind === 'callback') {
      const output = owner[outputOf(key)] as Output | undefined
      if (descriptor.internal && !output) continue
      const popup = 'popup' in primitive.capabilities
      options[key] = (...args: unknown[]) =>
        output?.emit(
          popup && key === 'onOpenChange'
            ? { open: args[0], details: args[1] }
            : key.endsWith('Complete')
              ? args[0]
              : { value: args[0], details: args[1] },
        )
      continue
    }
    if (!given || !(key in given)) {
      try {
        options[key] = (owner[key] as () => unknown)?.()
      } catch (error) {
        // An input that is required has no value until the template binds it (a part made first).
        if (!descriptor.required) throw error
      }
    }
    if (descriptor.controlled) {
      options[defaultKey(key)] = (owner[defaultKey(key)] as () => unknown)?.()
      const output = owner[`${key}Change`] as Output | undefined
      options[changeKey(key)] = (value: unknown, details: unknown) =>
        output?.emit({ [key]: value, details })
    }
  }
  return options
}

const hasEntries = (record: object | undefined) => {
  for (const _ in record) return true
  return false
}

const resolve = (value: unknown, state: unknown) =>
  typeof value === 'function' ? value(state) : value

/** Renders what changed now (NG0101: while Angular renders, that render takes it). */
export function renderNow(app: ApplicationRef) {
  return () => {
    if (app.destroyed) return
    try {
      app.tick()
    } catch (error) {
      if ((error as { code?: number }).code !== 101) throw error
    }
  }
}

export function derived<T>(root: Root, run: (instance: AnyInstance, tracker: Tracker) => T) {
  const version = signal(0)
  const result = computed(() => {
    version()
    root.revision()
    const reads: unknown[] = []
    const tracker: Tracker = {
      read<V>(cell: ReactiveCell<V>) {
        const value = cell.get()
        reads.push(cell, value)
        return value
      },
    }
    return { value: run(instanceOf(root), tracker), reads }
  })

  const sync = 'popup' in root.primitive.capabilities || 'renderer' in root.primitive.options
  const render = sync ? renderNow(inject(ApplicationRef)) : undefined
  let queued = false
  let rendering = false
  const bump = () => {
    // NG0600 while Angular evaluates: made from a microtask then, and now from a timer or observer.
    try {
      version.update((value) => value + 1)
      // A popup renders as React's sync lane does: what a timer or a position changed is in the DOM.
      if (render && !rendering) {
        rendering = true
        queueMicrotask(() => ((rendering = false), render()))
      }
    } catch {
      if (!queued) {
        queued = true
        queueMicrotask(() => {
          queued = false
          version.update((value) => value + 1)
        })
      }
    }
  }

  afterRenderEffect((onCleanup) => {
    const seen = result()
    const instance = instanceOf(root)
    onCleanup(
      untracked(() =>
        instance.watch((tracker) => {
          let changed = false
          for (let index = 0; index < seen.reads.length; index += 2) {
            const cell = seen.reads[index] as ReactiveCell<unknown>
            changed ||= !Object.is(tracker ? tracker.read(cell) : cell.get(), seen.reads[index + 1])
          }
          if (changed) {
            bump()
          }
        }),
      ),
    )
  })
  return result
}

export function evaluation(root: Root, slot: string, slotProps: Signal<Props>) {
  const seen = derived(root, (instance, tracker) => {
    const props = slotProps()
    return instance.part(slot as never, props).evaluate(props, tracker)
  })
  const result = computed(() => seen().value)
  return {
    result,
    attrs: computed(() => result().attrs),
    present: computed(() => result().present),
  }
}

export interface PartHooks {
  /** `null` outside a Root, where the hook wrote the host as a plain element. */
  readonly root?: Root | null | undefined
  readonly options?: (() => Props) | undefined
  readonly props?: ((authored?: Record<string, string>) => Props) | undefined
  readonly attrs?: ((own: Props) => Record<string, string | undefined>) | undefined
  readonly defaults?: Readonly<Record<string, unknown>> | undefined
  /** Style entries written after the author's `styleFn`. */
  readonly style?:
    | ((own: Record<string, string>) => Record<string, unknown> | undefined)
    | undefined
  readonly state?: (() => Record<string, unknown>) | undefined
  readonly present?: (() => boolean) | undefined
  readonly bound?:
    | ((instance: AnyInstance, element: HTMLElement) => void | (() => void))
    | undefined
  readonly ownField?: boolean | undefined
  readonly replaced?: readonly string[] | undefined
  /** How the part's own listeners are added (a part that handles `focus` on the bubbling `focusin`). */
  readonly listen?: BindOptions['listen'] | undefined
  /** Binds after the parts inside the element (a roving group, whose first flush needs its items). */
  readonly late?: boolean | undefined
  readonly early?: boolean | undefined
}

export function injectRoot(primitive: Primitive, alone = false) {
  const root = inject(tokenOf(primitive), { optional: true }) || (alone && createRoot(primitive))
  if (!root) {
    const name = pascal(primitive.name)
    throw new Error(
      `Base UI: ${name}RootContext is missing. ${name} parts must be placed within <${name}.Root>.`,
    )
  }
  return root
}

export function bindSlot(
  root: Root,
  slot: string,
  node: () => HTMLElement | null,
  props: Signal<Props>,
  hook?: PartHooks['bound'],
  options?: BindOptions & { evaluated?: () => unknown; early?: boolean; late?: boolean },
) {
  let unbind: Unbind | undefined
  const injector = inject(Injector)
  const partKey = computed(() => props()['key'])
  // The portal binds before the popup it holds (the dialog's internal backdrop is there for the focus manager).
  const bind = (onCleanup: (fn: () => void) => void) => {
    const element = node()
    // A part whose key changes is another part: it binds again.
    void partKey()
    if (!element) return
    const instance = instanceOf(root)
    const stop = (unbind = untracked(() => bindPart(instance, slot, element, props(), options)))
    const unbound = untracked(() => hook?.(instance, element))
    // A watching binding's listeners run after each later evaluation, once the DOM is patched; in
    // the `write` phase, before this effect unbinds an element that evaluation removed. A change
    // of its props calls `update` from the effect below, as before.
    const evaluated = stop.watching ? options?.evaluated : undefined
    let seen = evaluated && (options?.early ? undefined : untracked(evaluated))
    let given = evaluated && untracked(props)
    const commit =
      evaluated &&
      (() => {
        const result = evaluated()
        const next = props()
        const fresh = result !== seen && next === given
        seen = result
        given = next
        if (fresh) untracked(() => stop.update({ ...next }))
      })
    const watched = commit && untracked(() => afterRenderEffect({ write: commit }, { injector }))
    onCleanup(() => {
      watched?.destroy()
      unbound?.()
      stop()
      unbind = undefined
    })
  }
  if (options?.early) afterRenderEffect({ earlyRead: bind })
  else if (options?.late) afterRenderEffect({ read: bind })
  else afterRenderEffect(bind)
  afterRenderEffect(() => {
    const next = props()
    untracked(() => unbind?.update(next))
  })
}

export function injectPart(
  primitive: Primitive,
  slot: string | null,
  owner: object,
  hooks: PartHooks = {},
  /** `injectFormControl`, passed by the parts that hold a form control (the generator's `formParts`). */
  form?: typeof injectFormControl,
): PartRef {
  if (hooks.root === null) return plainPart({}, hooks.attrs?.({}))
  const root = hooks.root ?? injectRoot(primitive, slot === 'root')
  const inputs = owner as Inputs
  const ssrState = inject(SSR_STATE)
  const app = inject(ApplicationRef)
  const renderer = 'renderer' in primitive.options && {
    flushSync(fn: () => void) {
      fn()
      renderNow(app)()
    },
    hydrating: untracked(ssrState.hydrating),
  }
  const rooted = slot === 'root' || slot === null || capabilitySlot(primitive, slot, true)
  // A root another part owns already has its options: the part only binds its slot.
  if (rooted && !root.options) {
    const options = (root.options = computed(() => {
      const given = hooks.options?.()
      return { ...rootOptions(primitive, inputs, given), ...(renderer && { renderer }), ...given }
    }))
    effect(() => {
      const next = options()
      untracked(() => root.instance?.update(next as never))
    })
    afterNextRender(() => {
      const instance = instanceOf(root)
      instance.keep()
      instance.hydrated()
    })
    const injector = inject(Injector)
    const read = () => (root.options?.(), untracked(() => instanceOf(root).commit()))
    effect(() => untracked(() => afterRenderEffect({ read }, { injector })))
    inject(DestroyRef).onDestroy(() => root.instance?.destroy())
  }
  if (slot === null) return plainPart()

  const record = primitive.slots[slot] as SlotRecord
  injectRenderBegin(root, record, !!form)
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const read = (name: string) =>
    (
      (inputs[name.replace(/-(\w)/g, (_, char: string) => char.toUpperCase())] ?? inputs[name]) as
        | (() => unknown)
        | undefined
    )?.() ?? hooks.defaults?.[name]

  // First, so its effects write the Field's state before any part evaluates.
  const control = hooks.ownField ? undefined : form?.(root, slot, element, inputs)
  const slotProps = computed(() => {
    const props: Props = {}
    for (const name of Object.keys(record.props)) {
      props[name] = read(name)
    }
    return { ...props, ...hooks.props?.(authored) }
  })

  const evaluated = evaluation(root, slot, slotProps)
  const { result } = evaluated
  const present = computed(() => evaluated.present() && (hooks.present?.() ?? true))
  const state = computed(() =>
    hooks.state ? { ...(result().state as object), ...hooks.state() } : result().state,
  )
  const targeted = targetsOf(primitive).has(slot)
  const { authored, template, added } = authoredAttributes(
    element,
    [...Object.keys(owner), ...(hooks.replaced ?? [])],
    (owner.constructor as { ɵdir?: { selectors?: string[][] } }).ɵdir?.selectors?.map((selector) =>
      selector[1]!.toLowerCase(),
    ) ?? [
      `hamur${pascal(primitive.name)}${capabilitySlot(primitive, slot) ? '' : pascal(slot)}`.toLowerCase(),
    ],
    targeted ? [...record.names, 'id'] : record.names,
  )
  const attrs = computed(() => {
    const own = evaluated.attrs()
    const out = { ...own, ...hooks.attrs?.(own), ...authored }
    if (element.localName === 'button' && out.type === undefined && record.names.includes('type')) {
      out.type = 'button'
    }
    if ('aria-describedby' in authored) {
      out['aria-describedby'] = joinIds(authored['aria-describedby'], own['aria-describedby'])
    }
    return out
  })

  const boundAttribute = createBoundAttributes(
    element,
    () => ssrState.hydrating(),
    (name) => Boolean(template.bound?.includes(name)),
    (name) => (template.bound ??= []).push(name),
  )

  const key = () => slotProps().key
  const id = computed(() =>
    slot === 'root'
      ? (attrs().id ??
        (record.names.includes('id') && primitive.options.id ? undefined : (read('id') as string)))
      : ((read('id') as string | undefined) ??
        attrs().id ??
        (targeted ? generatedId(root, slot, key()) : undefined)),
  )

  if (record.present.length) {
    useHostPresence(element, present, `${capitalize(primitive.name)}${capitalize(slot)}`)
  }

  effect((onCleanup) => {
    const registered = id()
    if (targeted && present()) {
      root.gone.delete(slot)
      const unregister = untracked(() =>
        instanceOf(root)
          .part(slot as never, { key: key() })
          .register(registered),
      )
      onCleanup(() => (root.gone.add(slot), unregister()))
    }
  })

  // The part's own `style` joins the consumer's entry by entry; what they wrote statically stays.
  const authoredStyles = new Map<string, boolean>()
  effect(() => {
    const current = state()
    const classes = `${resolve(read('className'), current) ?? ''}`.split(/\s+/).filter(Boolean)
    const text = evaluated.attrs().style
    const own = text ? parseStyleText(text) : {}
    const fn = {
      ...(resolve(read('styleFn'), current) as object),
      ...hooks.style?.(own),
    } as Record<string, unknown>
    if (
      !classes.length &&
      !text &&
      !hasEntries(fn) &&
      !added.classes.length &&
      !hasEntries(added.styles)
    )
      return
    untracked(() => {
      // The server's part wrote it with the same value: the part's, not the consumer's. A property the
      // DOM does not know (a vendor one in jsdom) is only in the attribute text, and rewriting it empties it.
      const written = parseStyleText(element.getAttribute('style') ?? '')
      for (const name in own) {
        if (element.style.getPropertyValue(name) === own[name] || written[name] === own[name]) {
          added.styles[name] ??= own[name]
        }
      }
      keepAuthoredStyles(element, own, fn ?? {}, authoredStyles, added)
      const style: Record<string, string> = { ...own }
      for (const [key, value] of Object.entries(fn ?? {})) {
        if (value != null && value !== false && value !== '') {
          style[toCssName(key)] = toCssValue(key, value)
        }
      }
      writeClasses(element, added, classes, style)
    })
  })

  if (record.press.length) {
    useDisabledGuard(
      element,
      () => isHeld(result().state),
      () => false,
      { fallback: true },
    )
  }

  bindSlot(root, slot, () => (present() ? element : null), slotProps, hooks.bound, {
    presence: !capabilitySlot(primitive, slot),
    evaluated: result,
    ...hooks,
  })

  return {
    attrs,
    attr: (name) => boundAttribute(name, attrs()[name]),
    id,
    state,
    inputElement: () => control?.inputElement() ?? null,
  }
}
