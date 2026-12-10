import {
  DestroyRef,
  Directive,
  InjectionToken,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core'
import {
  CompositeListController,
  DEFAULT_COMPOSITE_LIST_CONTEXT,
} from '@hamur/ui-dom/popups/compositeList'
import { CompositeRootController, getCompositeItemProps } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeOrientation, ModifierKey } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeGridNavigator } from '@hamur/ui-dom/popups/gridNavigation'
import type { CompositeChangeEventDetails } from '@hamur/ui-core'
import { rovingCompositeRoot, rovingSubscribe } from '@hamur/ui-dom/roving-focus'
import type { RovingFocus } from '@hamur/ui-dom/roving-focus'
import { injectDirection } from './direction'
import { injectReactiveHost, optimisticState } from './reactiveHost'
import type {
  CompositeListContextValue,
  CompositeListRegistration,
  CompositeMetadata,
} from '@hamur/ui-dom/popups/compositeList'

export type { CompositeListContextValue, CompositeListRegistration, CompositeMetadata }

/**
 * Provided by a part that takes the elements below it out of the document (the content of an item
 * of the Navigation Menu): its items are in the list only while it says so, as the list ignores
 * elements that are not connected.
 */
export const COMPOSITE_PRESENCE = new InjectionToken<() => boolean>('BaseUiCompositePresence')

export const COMPOSITE_LIST = new InjectionToken<CompositeListContextValue<any>>(
  'BaseUiCompositeList',
)

export interface CompositeListOptions {
  getElementsRef(): { current: Array<HTMLElement | null> }
  getLabelsRef?(): { current: Array<string | null> } | undefined
  onMapChange?(map: Map<Element, CompositeMetadata<any>>): void
}

/**
 * Registers the items below the calling directive, assigns each its index in DOM order, and copies
 * the elements and labels to `elementsRef` and `labelsRef`. Returns the controller and the context
 * to put in the directive's `providers` for `COMPOSITE_LIST` (`context`).
 */
export function createCompositeList(options: CompositeListOptions) {
  const tick = signal(0)
  // Counted outside the signal: a registration runs inside an effect that must not subscribe to it.
  let tickCount = 0

  // Item registrations can happen without this directive updating. One flush after the DOM updates
  // rebuilds the refs for the whole batch.
  const controller = new CompositeListController({
    getElementsRef: options.getElementsRef,
    getLabelsRef: options.getLabelsRef,
    onMapChange: (map) => options.onMapChange?.(map),
    requestFlush() {
      tickCount += 1
      tick.set(tickCount)
    },
  })

  // Mounted from the first effect run, not after the render: upstream fills the refs in a layout
  // effect, which React runs before the layout effects of the parts above the list. Here the items
  // register in their effects and this one flushes before the parts above re-run theirs (the list
  // navigation's open sync in the Root); after the render, that sync saw an empty list and
  // highlighted the first item too late for the initial focus.
  effect(() => {
    tick()
    untracked(() => controller.mount())
  })
  inject(DestroyRef).onDestroy(() => controller.dispose())
  return controller
}

/**
 * `<ng-container hamurCompositeList [elementsRef]="refs">`: provides a composite list to the items
 * below it. The list a part owns (the Menu popup) uses `createCompositeList` and provides
 * `COMPOSITE_LIST` itself.
 */
@Directive({
  selector: '[hamurCompositeList]',
  exportAs: 'hamurCompositeList',
  providers: [
    {
      provide: COMPOSITE_LIST,
      useFactory: () => inject(CompositeList).controller.context,
    },
  ],
})
export class CompositeList {
  readonly elementsRef = input.required<{ current: Array<HTMLElement | null> }>()
  readonly labelsRef = input<{ current: Array<string | null> } | undefined>(undefined)
  readonly mapChange = input<((map: Map<Element, CompositeMetadata<any>>) => void) | undefined>(
    undefined,
  )

  readonly controller = createCompositeList({
    getElementsRef: () => this.elementsRef(),
    getLabelsRef: () => this.labelsRef(),
    onMapChange: (map) => this.mapChange()?.(map),
  })
}

export interface UseCompositeListItemParameters<Metadata> {
  guess?: boolean | undefined
  index?: number | undefined
  label?: string | null | undefined
  metadata?: Metadata | undefined
  textRef?: { current: HTMLElement | null } | undefined
}

/**
 * Registers the element with the nearest composite list and returns its index. Read `getParams` lazily:
 * inputs are not bound while the directive is constructed.
 */
export function useCompositeListItem<Metadata = unknown>(
  element: Element,
  getParams: () => UseCompositeListItemParameters<Metadata> = () => ({}),
  guess = false,
  /** Whether the element is in the list. A filtered-out item leaves it while it stays alive. */
  present: () => boolean = () => true,
) {
  const { register, unregister, subscribeMapChange, nextIndexRef } =
    inject(COMPOSITE_LIST, { optional: true }) ?? DEFAULT_COMPOSITE_LIST_CONTEXT

  // Guess the index from the creation order. This avoids a second pass after mount for flat lists
  // in DOM order; when the guess is wrong (grouped or out-of-order items), the flush after mount
  // corrects it.
  let guessedIndex = -1
  if (guess) {
    guessedIndex = nextIndexRef.current
    nextIndexRef.current += 1
  }
  const internalIndex = signal(guessedIndex)
  const presence = inject(COMPOSITE_PRESENCE, { optional: true })

  const registration = (): CompositeListRegistration<Metadata> => {
    const { metadata, index, label, textRef } = getParams()
    return { metadata: metadata ?? null, index: index ?? null, label, textRef }
  }

  // Inputs are bound after construction, so the first registration is the first effect run. The
  // label and metadata are part of the registration, so they register again when they change.
  effect(() => {
    const { label, metadata, index, textRef } = getParams()
    void [label, metadata, index, textRef]
    const isPresent = present() && (presence?.() ?? true)
    untracked(() => {
      if (isPresent) {
        register(element, registration())
      } else {
        unregister(element)
      }
    })
  })

  // Subscribed at construction, with the explicit index read when the map changes (inputs are not
  // bound yet): a list that flushes after its first render can do so before this item's first
  // render callback, which would leave the item without an index.
  const unsubscribe = subscribeMapChange((map) => {
    if (untracked(getParams).index != null) {
      return
    }
    const i = map.get(element)?.index
    if (i != null) {
      internalIndex.set(i)
    }
  })

  inject(DestroyRef).onDestroy(() => {
    unsubscribe()
    unregister(element)
  })

  return () => getParams().index ?? internalIndex()
}

/** What a composite root shares with its items (upstream's `CompositeRootContext`). */
export interface CompositeRootContextValue {
  readonly highlightedIndex: number
  onHighlightedIndexChange(index: number, shouldScrollIntoView?: boolean): void
  /** Focus entered the item at `index` or an element inside it (`focus-in`). */
  onItemFocus?: ((index: number, event: unknown) => void) | undefined
  /** A press inside an item: the focus it makes leaves the text of a field unselected. */
  onPointerDown?: ((event: Event) => void) | undefined
  readonly highlightItemOnHover: boolean
  relayKeyboardEvent(event: KeyboardEvent): void
}

export const COMPOSITE_ROOT = new InjectionToken<CompositeRootContextValue>('BaseUiCompositeRoot')

export interface CompositeRootOptions {
  orientation?: CompositeOrientation | undefined
  loopFocus?: boolean | undefined
  enableHomeAndEndKeys?: boolean | undefined
  modifierKeys?: ModifierKey[] | undefined
  /** Item indices that roving focus skips (items that are disabled and not focusable). */
  disabledIndices?: number[] | undefined
  /** The grid navigator (`getCompositeGrid`); without it the items are a flat list. */
  grid?: CompositeGridNavigator | undefined
  /** The index a wrap lands on. */
  onLoop?: ((event: KeyboardEvent, prevIndex: number, nextIndex: number) => number) | undefined
  /** The controlled highlighted index. */
  highlightedIndex?: number | undefined
  /** The uncontrolled initial highlighted index. Defaults to `0`. */
  defaultHighlightedIndex?: number | undefined
  /** Called before a different highlighted index commits; `details.cancel()` keeps it. */
  onHighlightedIndexChange?:
    | ((index: number, details: CompositeChangeEventDetails) => void)
    | undefined
  /** Matches the items' labels as the user types. */
  typeahead?: boolean | undefined
  /** Whether the starting tab stop follows its element when items are inserted before it. */
  followStartingTabStop?: boolean | undefined
  keepCaretOnPress?: boolean | undefined
  /** Defaults to `true`. */
  stopEventPropagation?: boolean | undefined
  /** Called with every map the list produces, before the root's own map handling. */
  beforeMapChange?: ((map: Map<Element, CompositeMetadata<any>>) => void) | undefined
  /** Called after the root's own map handling, with every map the list produces. */
  onMapChange?: ((map: Map<Element, CompositeMetadata<any>>) => void) | undefined
}

/**
 * The roving focus of a group (upstream's `CompositeRoot`): the controller, the list its items
 * register with, the context for `useCompositeItem` and the props of the root element. Put the
 * `list.context` and `context` in the directive's `providers` for `COMPOSITE_LIST` and
 * `COMPOSITE_ROOT`. Call from an injection context; `getOptions` is read lazily.
 */
export function createCompositeRoot(host: HTMLElement, getOptions: () => CompositeRootOptions) {
  const direction = injectDirection()
  const internalIndex = signal<number | undefined>(undefined)
  const [highlightedIndex, setHighlightedIndex] = optimisticState<number>(injectReactiveHost(), {
    get value() {
      const { highlightedIndex: controlled, defaultHighlightedIndex = 0 } = getOptions()
      return controlled ?? internalIndex() ?? defaultHighlightedIndex
    },
    get isControlled() {
      return getOptions().highlightedIndex != null
    },
    set: (index) => internalIndex.set(index),
  })
  const controller = new CompositeRootController(() => {
    const {
      highlightedIndex: _controlled,
      defaultHighlightedIndex: _default,
      beforeMapChange: _before,
      onMapChange: _after,
      ...options
    } = getOptions()
    return {
      ...options,
      stopEventPropagation: options.stopEventPropagation ?? true,
      direction: direction(),
      highlightedIndex: highlightedIndex(),
      setHighlightedIndex,
      getRootElement: () => host,
    }
  })
  inject(DestroyRef).onDestroy(() => controller.dispose())
  const list = createCompositeList({
    getElementsRef: () => controller.elementsRef,
    getLabelsRef: () => (untracked(getOptions).typeahead ? controller.labelsRef : undefined),
    onMapChange: (map) => {
      untracked(() => getOptions().beforeMapChange?.(map))
      controller.onMapChange(map)
      untracked(() => getOptions().onMapChange?.(map))
    },
  })
  // `disabledIndices` can resolve after the initial map population, so an uncontrolled tab stop
  // may now point at a skipped item.
  effect(() => {
    const { disabledIndices, highlightedIndex: controlled } = getOptions()
    void [disabledIndices, highlightedIndex()]
    if (controlled != null) {
      return
    }
    untracked(() => controller.onDisabledIndicesChange())
  })
  const context: CompositeRootContextValue = {
    get highlightedIndex() {
      return highlightedIndex()
    },
    onHighlightedIndexChange: controller.onHighlightedIndexChange,
    onItemFocus: controller.onItemFocus,
    onPointerDown: controller.onPointerDown,
    highlightItemOnHover: false,
    relayKeyboardEvent: controller.onRelayedKeyDown,
  }
  // Typed as the DOM event: the controller's event type is internal to the dom package, and the
  // declaration emit of the classes that hold this root cannot name it (TS4029).
  const onKeyDown: (event: KeyboardEvent) => void = controller.onKeyDown
  const onFocus: (event: FocusEvent) => void = controller.onFocus
  const onBlur: (event: FocusEvent) => void = controller.onBlur
  return {
    controller,
    list,
    context,
    /**
     * The root element's props: the key navigation, the text selection on focus, and the end of a
     * typeahead session when focus leaves (`onBlur`, bound to `focusout`).
     */
    props: { onFocus, onKeyDown, onBlur },
  }
}

/**
 * An item of the nearest composite root (upstream's `CompositeItem`): registers the element with
 * the list and returns the props for the roving tab stop. Read `getParams` lazily. With `guess`,
 * the first render takes the index from the creation order (rendered on the server).
 */
export function useCompositeItem<Metadata>(
  element: HTMLElement,
  getParams: () => UseCompositeListItemParameters<Metadata> = () => ({}),
  guess = false,
) {
  const root = inject(COMPOSITE_ROOT)
  const index = useCompositeListItem(element, getParams, guess)
  return {
    index,
    /** Reads the highlighted index, so call it where the host props are built. */
    getProps: () => {
      const { onFocus, ...props } = getCompositeItemProps({
        index: index(),
        highlightedIndex: root.highlightedIndex,
        highlightItemOnHover: root.highlightItemOnHover,
        onHighlightedIndexChange: root.onHighlightedIndexChange,
        onItemFocus: root.onItemFocus,
        getElement: () => element,
      })
      // React's `onFocus`: focus anywhere inside the item (a nested composite) makes it the stop.
      return { ...props, onFocusIn: onFocus, onPointerDown: root.onPointerDown }
    },
  }
}

/** A roving focus engine as the composite root its items read: the tab stop is a signal fed by the engine. */
export function rovingSignalRoot(roving: RovingFocus): CompositeRootContextValue {
  const index = signal(roving.highlightedIndex)
  inject(DestroyRef).onDestroy(rovingSubscribe(roving)(() => index.set(roving.highlightedIndex)))
  const value = () => rovingCompositeRoot(roving, roving.highlightedIndex)
  return {
    get highlightedIndex() {
      return index()
    },
    onHighlightedIndexChange: (next, scroll) => value().onHighlightedIndexChange(next, scroll),
    onItemFocus: (next, event) => value().onItemFocus(next, event),
    highlightItemOnHover: false,
    relayKeyboardEvent: (event) => value().relayKeyboardEvent(event),
  }
}
