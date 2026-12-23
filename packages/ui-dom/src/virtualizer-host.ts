import { contains } from '@hamur/ui-utils/shadowDom'
import type {
  FollowReading,
  VirtualizerActiveItem,
  VirtualizerAnchor,
  VirtualizerItemAria,
  VirtualizerItemMetrics,
  VirtualizerLayout,
  VirtualizerScrollToIndexOptions,
} from '@hamur/ui-core'
import { VIRTUALIZER_STATIC_ITEMS_WARNING, VIRTUALIZER_TWO_IN_HOST_WARNING } from '@hamur/ui-core'

/**
 * The contract between a component that owns a collection (Listbox, Combobox, Select, Tree, Grid
 * List, DataTable, Cascader) and the `Virtualizer` rendered inside it
 * (`docs/design/log/virtualizer.md`, row 37). The static part never changes on a highlight, so the
 * Items that read it do not render again; the reactive part is read by the Virtualizer only.
 */

/** What a registered Virtualizer gives its host. */
export interface VirtualizerHandle {
  readonly enabled: boolean
  /** The Virtualizer's `columnCount`: the total columns when it windows them. */
  readonly columnCount: number | undefined
  scrollToIndex(index: number, options?: VirtualizerScrollToIndexOptions): void
  /** Scrolls a windowed column into the column range; `false` when the columns are not windowed. */
  scrollToColumn(index: number): boolean
  getItemMetrics(index: number): VirtualizerItemMetrics | null
  getIndexAtOffset(offset: number): number | null
  remeasure(): void
  /** Scrolls back to the first row. */
  resetScroll(): void
  getScrollElement(): HTMLElement | null
  /** The edge the scroll position stays at (`anchor`). */
  readonly anchor: VirtualizerAnchor
  /** The position now and the one that shows the end, in the rows' space; `null` while unmounted. */
  readEnd(): FollowReading | null
  /** Scrolls to the end at once, whatever the scroller's `scroll-behavior`. */
  scrollToEnd(): void
  /**
   * Gives the choice to stay at the end to `follower` in place of the 1px rule of `anchor="end"`;
   * `null` gives it back. It is asked when the rows or the sizes change, and with `writing` right
   * before the position is written.
   */
  setFollower(follower: VirtualizerFollower | null): void
  /** Calls `listener` with the keys before and after, a microtask after the collection changed. */
  subscribeKeys(listener: VirtualizerKeysListener): () => void
  /** Keeps the last `count` rows mounted, so the ones that are added there can be read. */
  keepTail(count: number): void
  /** The keys of the rows, in order, mounted or not. */
  getKeys(): readonly string[]
  /** The mounted element of the row with this key. */
  getRowElement(key: string): Element | null
  /** The key of the mounted row `element` is or is in. */
  getRowKey(element: Element): string | undefined
  /** The groups in order; none while unmounted, without groups or in a horizontal list. */
  readGroups(): readonly VirtualizerGroupReading[]
  /**
   * Scrolls the header of the group with this key to the start of the scroller at once, corrected as
   * the rows on the way are measured. `false` for a key without a windowed group.
   */
  scrollToGroup(key: string, options?: { paddingStart?: number | undefined }): boolean
  /**
   * What takes the focus for the group with this key, while it is mounted: its wrapper, or inside a
   * host the first of its rows that can.
   */
  getGroupElement(key: string): HTMLElement | null
  /** Remembers what is at the start of the scroller; the returned function scrolls back to it. */
  savePosition(): () => void
}

export interface VirtualizerGroupReading {
  readonly key: string
  /** The px from the start of the scroll content to the header; `undefined` with `enabled={false}`. */
  readonly offset: number | undefined
}

export type VirtualizerFollower = (writing: boolean) => boolean
export type VirtualizerKeysListener = (
  previousKeys: readonly string[],
  keys: readonly string[],
) => void

const handlesByElement = new Map<Element, VirtualizerHandle>()
const virtualizerWatchers = new Set<(element: Element) => void>()

/** Tells the watchers that a Virtualizer has its scroller and first position, or that it left. */
export function publishVirtualizer(element: Element) {
  virtualizerWatchers.forEach((watcher) => watcher(element))
}

/**
 * Calls `listener` with the mounted Virtualizers inside `boundary`, now and each time one mounts in
 * it or one of them unmounts; returns the stop.
 */
export function watchVirtualizers(
  boundary: Element,
  listener: (handles: readonly VirtualizerHandle[]) => void,
) {
  let inside = new Set<Element>()
  const read = () => {
    inside = new Set(
      Array.from(handlesByElement.keys()).filter((element) => contains(boundary, element)),
    )
    listener(Array.from(inside, (element) => handlesByElement.get(element)!))
  }
  const watcher = (element: Element) => {
    if (inside.has(element) || contains(boundary, element)) {
      read()
    }
  }
  virtualizerWatchers.add(watcher)
  read()
  return () => {
    virtualizerWatchers.delete(watcher)
  }
}

/** Records the element a mounted Virtualizer renders, `null` to forget it. */
export function setVirtualizerElement(element: Element, handle: VirtualizerHandle | null) {
  if (handle) {
    handlesByElement.set(element, handle)
  } else {
    handlesByElement.delete(element)
  }
}

/** The mounted Virtualizer that renders `element` or one of its ancestors below `boundary`. */
export function findVirtualizerHandle(
  element: Element | null,
  boundary: Element | null,
): VirtualizerHandle | null {
  for (let node = element; node && node !== boundary; node = node.parentElement) {
    const handle = handlesByElement.get(node)
    if (handle) {
      return handle
    }
  }
  return null
}

export interface VirtualizerRegistry {
  /** Registers a Virtualizer; the cleanup removes it. A second one is ignored with a warning. */
  register(handle: VirtualizerHandle): () => void
  /** The registered Virtualizer, enabled or not. */
  get(): VirtualizerHandle | null
  /** Whether an enabled Virtualizer is registered. */
  isActive(): boolean
  /** Called when a Virtualizer registers, unregisters or changes `enabled`. */
  subscribe(listener: () => void): () => void
  /** A registered Virtualizer changed `enabled`. */
  notify(): void
  /** An Item rendered outside the Virtualizer's children while one is registered. */
  reportStaticItem(): void
}

export interface VirtualizerHostConfiguration {
  layout: VirtualizerLayout
  orientation: 'vertical' | 'horizontal'
  grouped: boolean
}

/** The static part of a host: identical for the life of the host component. */
export interface VirtualizerHost {
  componentName: string
  itemAria: VirtualizerItemAria
  registry: VirtualizerRegistry
  /** Whether the rows are the host's Item part, which reads its index from the item channel. */
  rendersItemPart: boolean
  /** The layout the host's markup needs; the Virtualizer's `layout` prop otherwise. */
  layout?: VirtualizerLayout | undefined
  /** The key of an item of an object collection the host owns, when the app passes no `getItemKey`. */
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  /** Warns, in development, about a Virtualizer configuration the host cannot render. */
  warnUnsupportedConfiguration(configuration: VirtualizerHostConfiguration): void
}

/** The reactive part of a host: its collection and what it has highlighted. */
export interface VirtualizerHostState<Item = unknown> {
  /** The items, flat, in navigation order. */
  collection: readonly Item[]
  /** The groups of the collection, when it is grouped. */
  groups: readonly { items: readonly Item[] }[] | null
  activeItem: VirtualizerActiveItem | null
  /** Items per row in a grid layout. */
  columns: number | null
}

export function createVirtualizerRegistry(): VirtualizerRegistry {
  let current: VirtualizerHandle | null = null
  let warnedStatic = false
  let staticReported = false
  let warnedTwo = false
  const warnStatic = () => {
    if (
      process.env.NODE_ENV !== 'production' &&
      staticReported &&
      !warnedStatic &&
      current?.enabled
    ) {
      warnedStatic = true
      console.warn(VIRTUALIZER_STATIC_ITEMS_WARNING)
    }
  }
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  return {
    register(handle) {
      if (current && current !== handle) {
        if (process.env.NODE_ENV !== 'production' && !warnedTwo) {
          warnedTwo = true
          console.warn(VIRTUALIZER_TWO_IN_HOST_WARNING)
        }
        return () => {}
      }
      current = handle
      notify()
      warnStatic()
      return () => {
        if (current === handle) {
          current = null
          notify()
        }
      }
    },
    get: () => current,
    isActive: () => current?.enabled === true,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    notify,
    reportStaticItem() {
      staticReported = true
      warnStatic()
    },
  }
}

/** The registries of a host with one Virtualizer per column (Cascader), keyed by column. */
export interface VirtualizerRegistryGroup {
  add(key: number, registry: VirtualizerRegistry): () => void
  get(key: number): VirtualizerRegistry | undefined
  /** Whether any column has an enabled Virtualizer. */
  isActive(): boolean
  subscribe(listener: () => void): () => void
}

export function createVirtualizerRegistryGroup(): VirtualizerRegistryGroup {
  const registries = new Map<number, VirtualizerRegistry>()
  const listeners = new Set<() => void>()
  const notify = () => listeners.forEach((listener) => listener())
  return {
    add(key, registry) {
      registries.set(key, registry)
      const unsubscribe = registry.subscribe(notify)
      notify()
      return () => {
        unsubscribe()
        if (registries.get(key) === registry) {
          registries.delete(key)
        }
        notify()
      }
    },
    get: (key) => registries.get(key),
    isActive: () => Array.from(registries.values()).some((registry) => registry.isActive()),
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export function createVirtualizerHost(options: {
  componentName: string
  itemAria: VirtualizerItemAria
  registry: VirtualizerRegistry
  rendersItemPart?: boolean | undefined
  layout?: VirtualizerLayout | undefined
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  unsupported?: ((configuration: VirtualizerHostConfiguration) => string | null) | undefined
}): VirtualizerHost {
  const warned = new Set<string>()
  return {
    componentName: options.componentName,
    itemAria: options.itemAria,
    registry: options.registry,
    rendersItemPart: options.rendersItemPart ?? true,
    layout: options.layout,
    getItemKey: options.getItemKey,
    warnUnsupportedConfiguration(configuration) {
      if (process.env.NODE_ENV === 'production') {
        return
      }
      const message = options.unsupported?.(configuration)
      if (message && !warned.has(message)) {
        warned.add(message)
        console.warn(message)
      }
    },
  }
}

/**
 * The highlight path of a host with a registered Virtualizer: the host scrolls the target into
 * view itself, then calls the app's `onItemHighlighted` if given. Without an enabled Virtualizer
 * it is the app's handler, unchanged.
 */
export function withVirtualizerHighlight<Args extends [unknown, { index: number }, ...unknown[]]>(
  registry: VirtualizerRegistry,
  handler: ((...args: Args) => void) | undefined,
): ((...args: Args) => void) | undefined {
  if (!registry.isActive()) {
    return handler
  }
  return (...args: Args) => {
    registry.get()?.scrollToIndex(args[1].index)
    handler?.(...args)
  }
}

/** A host's key for an item by its value: the value when it is a string or number, else the index. */
export function getVirtualizerValueKey(value: unknown, index: number): string | number {
  return typeof value === 'string' || typeof value === 'number' ? value : index
}
