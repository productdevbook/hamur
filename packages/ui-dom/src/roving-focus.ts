import { contains } from '@hamur/ui-utils/shadowDom'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import type { CompositeChangeEventDetails } from '@hamur/ui-core'
import { keyed } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  Keyed,
  KeyedInit,
  PartContext,
} from '@hamur/ui-core/primitive/index'
import type { RovingFocus, RovingFocusItem } from '@hamur/ui-core/roving-focus'
import { CompositeListController } from './popups/compositeList'
import type { CompositeListContextValue, CompositeMetadata } from './popups/compositeList'
import { CompositeRootController } from './popups/compositeRoot'
import type {
  CompositeFocusEvent,
  CompositeKeyboardEvent,
  CompositeRootParams,
} from './popups/compositeRoot'

export type { CompositeFocusEvent, CompositeKeyboardEvent } from './popups/compositeRoot'
export { rovingFocusItem } from '@hamur/ui-core/roving-focus'
export type {
  RovingFocus,
  RovingFocusItem,
  RovingFocusItemApi,
  RovingFocusItemConfig,
} from '@hamur/ui-core/roving-focus'

/** How a roving group moves its tab stop: the keys, the wrap, typeahead and the hover. */
export interface RovingFocusParams extends Omit<
  CompositeRootParams,
  'highlightedIndex' | 'setHighlightedIndex' | 'getRootElement' | 'onHighlightedIndexChange'
> {
  /** The highlighted index the owner holds; the engine holds its own while it is `undefined`. */
  highlightedIndex?: number | undefined
  /** The uncontrolled highlighted index at the start. @default 0 */
  defaultHighlightedIndex?: number | undefined
  /** Commits a change of a controlled `highlightedIndex`. */
  setHighlightedIndex?: ((index: number) => void) | undefined
  /** Called before a different index commits; `cancel()` keeps the key and the tab stop alone. */
  onHighlightedIndexChange?:
    | ((index: number, eventDetails: CompositeChangeEventDetails) => void)
    | undefined
  /** Whether hovering an item focuses it. */
  highlightItemOnHover?: boolean | undefined
  /** Called with each new map of the items, before the group corrects its tab stop for it. */
  onMapChange?: ((map: ReadonlyMap<Element, CompositeMetadata<any>>) => void) | undefined
  /**
   * Whether every change of the items is applied a microtask later, as one map: a renderer that
   * attaches an item twice in one commit (StrictMode) then publishes one map, not three.
   */
  batchMapChanges?: boolean | undefined
}

const primary = <T>(items: readonly RovingFocusItem<T>[]) =>
  items.find((item) => !item.nested) ?? items[0]

class RovingFocusEngine<Metadata> implements RovingFocus<Metadata> {
  private root: HTMLElement | null = null
  private ownIndex: number
  // An element can be registered twice (a Toolbar.Button rendering a Toggle): the group's own
  // item's metadata is published whatever the order, and each one hears its tab stop.
  private readonly items = new Map<Element, RovingFocusItem<Metadata>[]>()
  private readonly stops = new Map<Element, boolean>()
  private readonly listeners = new Set<() => void>()
  private readonly list: CompositeListController
  private readonly controller: CompositeRootController
  private lastDisabled: number[] | undefined
  private populated = false
  private disposed = false
  map: ReadonlyMap<Element, CompositeMetadata<Metadata>> = new Map()

  constructor(private readonly getParams: () => RovingFocusParams) {
    this.ownIndex = getParams().defaultHighlightedIndex ?? 0
    this.controller = new CompositeRootController(() => {
      const params = this.getParams()
      return {
        ...params,
        highlightedIndex: this.highlightedIndex,
        setHighlightedIndex: this.commit,
        getRootElement: () => this.root,
      }
    })
    this.list = new CompositeListController({
      getElementsRef: () => this.controller.elementsRef,
      getLabelsRef: () => (this.getParams().typeahead ? this.controller.labelsRef : undefined),
      onMapChange: (map) => {
        this.map = map as never
        if (map.size > 0) this.populated = true
        this.getParams().onMapChange?.(map)
        this.controller.onMapChange(map)
        this.update()
      },
      // Once the group holds items, an item registers as its element is in the page (a bind), so
      // the map is applied at once, in the same commit as the item. Until then the first map, which
      // picks the tab stop, waits for the items of the same pass (a renderer that binds the group
      // before them), as the map of a group attached after them is complete.
      requestFlush: () =>
        this.populated && !this.getParams().batchMapChanges
          ? this.list.flushIfDirty()
          : queueMicrotask(() => this.disposed || this.list.flushIfDirty()),
    })
  }

  get highlightedIndex() {
    return this.getParams().highlightedIndex ?? this.ownIndex
  }

  get elements() {
    return this.controller.elementsRef.current
  }

  private readonly commit = (index: number) => {
    const params = this.getParams()
    if (params.highlightedIndex === undefined) this.ownIndex = index
    else params.setHighlightedIndex?.(index)
    this.update()
  }

  /** Tells each item whether it holds the stop now, then the subscribers. */
  private update() {
    const highlighted = this.elements[this.highlightedIndex]
    for (const [element, items] of this.items) {
      const stop = element === highlighted
      if (this.stops.get(element) === stop) continue
      this.stops.set(element, stop)
      for (const item of items) item.onTabStopChange?.(stop)
    }
    for (const listener of this.listeners) listener()
  }

  attachRoot(element: HTMLElement) {
    this.root = element
    this.list.mount()
    this.controller.observeHidden()
    // A group mounted without items applies the items of a later pass at once, in their commit.
    queueMicrotask(() => {
      if (this.root === element) this.populated = true
    })
    return () => {
      if (this.root !== element) return
      this.root = null
      this.list.unmount()
    }
  }

  register(element: HTMLElement, item: RovingFocusItem<Metadata> = {}) {
    const registered = this.items.get(element) ?? []
    if (registered.includes(item)) {
      // The same item again: its metadata changed, and the element keeps its place in the map.
      if (primary(registered) === item) this.publish(element, item)
      return () => this.release(element, item)
    }
    const items = [...registered, item]
    this.items.set(element, items)
    if (primary(items) === item) this.publish(element, item)
    const stop = this.stops.get(element)
    if (stop !== undefined && items.length > 1) item.onTabStopChange?.(stop)
    else if (stop === undefined && this.elements[this.highlightedIndex] === element) {
      // Back at its place while the group was detached: the map is unchanged, so it is not sent.
      this.stops.set(element, true)
      item.onTabStopChange?.(true)
    }
    return () => this.release(element, item)
  }

  private release(element: HTMLElement, item: RovingFocusItem<Metadata>) {
    const current = this.items.get(element)
    if (!current?.includes(item)) return
    const rest = current.filter((other) => other !== item)
    if (rest.length) {
      this.items.set(element, rest)
      if (primary(current) === item) this.publish(element, primary(rest))
      return
    }
    this.items.delete(element)
    this.stops.delete(element)
    this.list.unregister(element)
  }

  private publish(element: HTMLElement, item: RovingFocusItem<Metadata>) {
    this.list.register(element, {
      metadata: item.metadata ?? null,
      index: item.index ?? null,
      label: item.label,
      textRef: undefined,
    })
  }

  indexOf(element: Element) {
    return this.map.get(element)?.index ?? -1
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  highlight(index: number, scrollIntoView = false) {
    this.controller.onHighlightedIndexChange(index, scrollIntoView)
  }

  highlightElement(element: Element) {
    const index = this.indexOf(element)
    if (index !== -1) this.highlight(index)
  }

  flush() {
    this.list.flushIfDirty()
  }

  sync() {
    const { disabledIndices } = this.getParams()
    if (disabledIndices !== this.lastDisabled) {
      this.lastDisabled = disabledIndices
      if (this.getParams().highlightedIndex === undefined) this.controller.onDisabledIndicesChange()
    }
    this.update()
  }

  onKeyDown = (event: CompositeKeyboardEvent) => this.controller.onKeyDown(event)
  onFocus = (event: CompositeFocusEvent) => this.controller.onFocus(event)
  onPointerDown = (event: { target?: EventTarget | null }) => this.controller.onPointerDown(event)
  onBlur = (event: { relatedTarget?: EventTarget | null }) => {
    if (this.getParams().typeahead) this.controller.onBlur(event)
  }
  relayKeyDown = (event: CompositeKeyboardEvent) => this.controller.onRelayedKeyDown(event)

  onItemFocus(element: Element, event?: CompositeFocusEvent) {
    // A portaled popup's focus reaches the item through the component tree, not the DOM.
    if (event?.target != null && !contains(element, event.target as Element)) return
    const index = this.indexOf(element)
    if (index !== -1) this.controller.onItemFocus(index, event)
  }

  onItemHover(element: Element) {
    if (!this.getParams().highlightItemOnHover) return
    if (this.elements[this.highlightedIndex] === element) return
    if (!isElementDisabled(element as HTMLElement)) (element as HTMLElement).focus()
  }

  dispose() {
    this.disposed = true
    this.list.dispose()
    this.controller.dispose()
    this.listeners.clear()
  }
}

/**
 * Makes a roving focus group (the composite root of Toolbar, Tabs, Accordion, ToggleGroup and
 * RadioGroup). `getParams` is read on every event, so the owner's current options apply.
 */
export function createRovingFocus<Metadata = unknown>(
  getParams: () => RovingFocusParams = () => ({}),
): RovingFocus<Metadata> {
  return new RovingFocusEngine<Metadata>(getParams)
}

/** What `rovingFocusRoot` adds to a primitive's api. */
export interface RovingFocusRootApi {
  /** The group's engine, which its items register with. */
  readonly roving: RovingFocus
  /** The renderer's text direction (its direction provider's). */
  setRtl(rtl: boolean): void
}

export interface RovingFocusRootConfig<St = any, Op = any> {
  /** The slot that is the group's element. Defaults to `root`. */
  readonly slot?: string | undefined
  /** The engine's params from the instance's state and options; the direction is the renderer's. */
  readonly params: (
    state: St,
    options: Op,
    instance: AnyInstance,
  ) => Omit<RovingFocusParams, 'direction'>
  /** Whether the group owns its roving focus (a ToggleGroup in a Toolbar does not). */
  readonly enabled?: ((state: St, options: Op) => boolean) | undefined
}

const retired = new WeakMap<object, { roving: RovingFocus; destroy(): void }>()

/**
 * The group's side of a roving focus (rule 6): the engine in the api, the group element's keys,
 * focus, pointer and blur events, and its `bind`. A controlled `highlightedIndex` and the
 * `disabledIndices` the params read are synced when they change.
 */
export function rovingFocusRoot<St = any, Op = any>(
  config: RovingFocusRootConfig<St, Op>,
): Behavior<{}, { rtl: boolean }, RovingFocusRootApi> {
  const enabled = config.enabled ?? (() => true)
  const on = (handle: (roving: RovingFocus, event: any) => void) => (event: Event, part: any) => {
    if (enabled(part.state, part.options)) handle((part.api as RovingFocusRootApi).roving, event)
  }
  const params = (state: any, options: any, instance: AnyInstance): RovingFocusParams => ({
    ...config.params(state, options, instance),
    direction: state.rtl ? 'rtl' : 'ltr',
  })
  return {
    name: 'rovingFocusRoot',
    state: () => ({ rtl: false }),
    api: (context) => {
      const { instance } = context
      let kept = retired.get(instance)
      retired.delete(instance)
      if (!kept) {
        const roving = createRovingFocus(() => params(context.state, context.options, instance))
        let last: unknown[] | undefined
        const stop = instance.watch((tracker) => {
          const view = instance.view(tracker)
          const { highlightedIndex, disabledIndices } = params(view.state, view.options, instance)
          const next = [highlightedIndex, disabledIndices]
          if (last && !next.every((value, index) => Object.is(value, last![index]))) roving.sync()
          last = next
        })
        kept = { roving, destroy: () => (stop(), roving.dispose()) }
      }
      const runtime = kept
      // An instance destroyed and kept again in the same task (StrictMode) keeps its engine, which
      // its items registered with meanwhile.
      context.own(() => {
        retired.set(instance, runtime)
        queueMicrotask(() => {
          if (retired.get(instance) !== runtime || !instance.destroyed) return
          retired.delete(instance)
          runtime.destroy()
        })
      })
      return {
        roving: runtime.roving,
        setRtl: (rtl: boolean) => context.set('rtl', rtl),
      }
    },
    slots: {
      [config.slot ?? 'root']: {
        on: {
          keydown: on((roving, event) => roving.onKeyDown(event)),
          focusin: on((roving, event) => roving.onFocus(event)),
          pointerdown: on((roving, event) => roving.onPointerDown(event)),
          focusout: on((roving, event) => roving.onBlur(event)),
        },
        bind: (el: Element, part: any) =>
          enabled(part.state, part.options)
            ? (part.api as RovingFocusRootApi).roving.attachRoot(el as HTMLElement)
            : undefined,
      },
    },
  }
}

/** What `rovingFocusSlots` adds to a primitive's api. */
export interface RovingFocusSlotsApi {
  /** Registers a repeated item slot's element with the group; returns the detach. */
  attachRovingSlot(element: HTMLElement, part: PartContext): () => void
}

export interface RovingFocusSlotsConfig<St = any, Op = any> {
  /** The repeated slots that are items of the group (a Toolbar's buttons, a tab list's tabs). */
  readonly slots: readonly string[]
  /** The group's engine; the instance's own (`rovingFocusRoot`'s) by default. */
  readonly roving?: ((state: St, options: Op, api: any) => RovingFocus | undefined) | undefined
  /** The metadata the item registers; an equal plain object does not register it again. */
  readonly metadata?: ((state: St, options: Op, props: any) => unknown) | undefined
  /** The item's key; its `key` prop by default. */
  readonly key?: ((state: St, options: Op, props: any) => unknown) | undefined
  /** The item's typeahead label; its text when `undefined`. */
  readonly label?: ((state: St, options: Op, props: any) => string | null | undefined) | undefined
  /** The item's fixed index, when it differs from the DOM order. */
  readonly index?: ((state: St, options: Op, props: any) => number | undefined) | undefined
}

const same = (a: unknown, b: unknown) => {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Object.getPrototypeOf(a) !== Object.prototype) return false
  const keys = Object.keys(a)
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => Object.is((a as never)[key], (b as never)[key]))
  )
}

/**
 * Items that are repeated slots of the group's own instance (rule 6), told apart by their key:
 * each element registers with the engine, and `tabStop` holds the key of the item that has the
 * tab stop, read per item as `state.tabStop.is(key)`.
 */
export function rovingFocusSlots<St = any, Op = any>(
  config: RovingFocusSlotsConfig<St, Op>,
): Behavior<{}, { tabStop: KeyedInit<unknown> }, RovingFocusSlotsApi> {
  const keyOf = config.key ?? ((_: St, __: Op, props: { key?: unknown }) => props.key)
  const rovingOf =
    config.roving ?? ((_: St, __: Op, api: Partial<RovingFocusRootApi>) => api.roving)
  const on = {
    focus(event: FocusEvent, part: any) {
      rovingOf(part.state, part.options, part.api)?.onItemFocus(part.el, event)
    },
    mousemove(_: MouseEvent, part: any) {
      rovingOf(part.state, part.options, part.api)?.onItemHover(part.el)
    },
  }
  const attach = (el: Element, part: any) =>
    (part.api as RovingFocusSlotsApi).attachRovingSlot(el as HTMLElement, part)
  return {
    name: 'rovingFocusSlots',
    state: () => ({ tabStop: keyed<unknown>(undefined) }),
    api: (context) => ({
      attachRovingSlot(element, part) {
        const { instance } = context
        const holder = () => (context.state as unknown as { tabStop: Keyed<unknown> }).tabStop
        const release = (key: unknown) => {
          if (key !== undefined && Object.is(holder().value, key)) context.set('tabStop', undefined)
        }
        let current: unknown[] | undefined
        let item: (RovingFocusItem & { onTabStopChange(stop: boolean): void }) | undefined
        let unregister: (() => void) | undefined
        const sync = (state: St, options: Op) => {
          const roving = rovingOf(state, options, instance.api)
          const metadata = config.metadata?.(state, options, part.props)
          const key = keyOf(state, options, part.props)
          const label = config.label?.(state, options, part.props)
          const index = config.index?.(state, options, part.props)
          const next = [roving, metadata, key, label, index]
          if (current && next.every((value, at) => same(value, current![at]))) return
          // Only the metadata, label or index changed: the same item registers again.
          if (item && current && current[0] === roving && Object.is(current[2], key)) {
            current = next
            item.metadata = metadata
            item.label = label
            item.index = index
            roving!.register(element, item)
            return
          }
          unregister?.()
          release(current?.[2])
          current = next
          item = roving && {
            metadata,
            label,
            index,
            onTabStopChange: (stop: boolean) => (stop ? context.set('tabStop', key) : release(key)),
          }
          unregister = item && roving!.register(element, item)
        }
        const stop = instance.watch((tracker) => {
          const view = instance.view(tracker) as unknown as { state: St; options: Op }
          sync(view.state, view.options)
        })
        const stopProps = part.watchProps?.(() =>
          sync(instance.state as unknown as St, instance.options as unknown as Op),
        )
        return () => {
          stop()
          stopProps?.()
          unregister?.()
          release(current?.[2])
        }
      },
    }),
    slots: Object.fromEntries(config.slots.map((slot) => [slot, { on, bind: attach }])),
  }
}

/** The composite root a renderer's older composite items read (`CompositeRootContext`). */
export interface RovingCompositeRoot {
  highlightedIndex: number
  onHighlightedIndexChange(index: number, scrollIntoView?: boolean): void
  onItemFocus(index: number, event: unknown): void
  highlightItemOnHover: boolean
  relayKeyboardEvent(event: unknown): void
}

const subscribers = new WeakMap<RovingFocus, (listener: () => void) => () => void>()
/** One stable `subscribe` per engine, for a renderer's external store. */
export function rovingSubscribe(roving: RovingFocus) {
  let subscribe = subscribers.get(roving)
  if (!subscribe) subscribers.set(roving, (subscribe = (listener) => roving.subscribe(listener)))
  return subscribe
}

const roots = new WeakMap<RovingFocus, RovingCompositeRoot>()
/**
 * An engine as the composite root that the components a group renders read (a Menu.Trigger or a
 * button in a Toolbar): one value per highlighted index.
 */
export function rovingCompositeRoot(roving: RovingFocus, highlightedIndex: number) {
  let value = roots.get(roving)
  if (value?.highlightedIndex !== highlightedIndex) {
    value = {
      highlightedIndex,
      onHighlightedIndexChange: (index, scroll) => roving.highlight(index, scroll),
      onItemFocus: (index, event) => {
        const element = roving.elements[index]
        if (element) roving.onItemFocus(element, event as never)
      },
      highlightItemOnHover: false,
      relayKeyboardEvent: (event) => roving.relayKeyDown(event as never),
    }
    roots.set(roving, value)
  }
  return value
}

const lists = new WeakMap<RovingFocus, CompositeListContextValue<any>>()
/** An engine as the composite list those components register with (`CompositeListContext`). */
export function rovingCompositeList(roving: RovingFocus): CompositeListContextValue<any> {
  let list = lists.get(roving)
  if (list) return list
  const registered = new Map<Element, () => void>()
  const unregister = (node: Element) => {
    registered.get(node)?.()
    registered.delete(node)
  }
  list = {
    register(node, registration) {
      unregister(node)
      const metadata = registration.metadata ?? undefined
      const item = { metadata, label: registration.label, nested: true }
      registered.set(node, roving.register(node as HTMLElement, item))
    },
    unregister,
    // An item registers in its ref, before it subscribes: it learns the map applied meanwhile.
    subscribeMapChange(fn) {
      if (roving.map.size) fn(roving.map as never)
      return roving.subscribe(() => fn(roving.map as never))
    },
    nextIndexRef: { current: 0 },
  }
  lists.set(roving, list)
  return list
}
