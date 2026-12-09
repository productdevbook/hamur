import { getContext, onDestroy, onMount, setContext, untrack } from 'svelte'
import { CompositeRootController, getCompositeItemProps } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeRootParams } from '@hamur/ui-dom/popups/compositeRoot'
import { useDirection } from './direction.svelte'
import {
  CompositeListController,
  DEFAULT_COMPOSITE_LIST_CONTEXT,
} from '@hamur/ui-dom/popups/compositeList'
import type {
  CompositeListContextValue,
  CompositeListRegistration,
  CompositeMetadata,
} from '@hamur/ui-dom/popups/compositeList'
import type { Lifetime } from './lifetime.svelte'

export type { CompositeListContextValue, CompositeListRegistration, CompositeMetadata }

const CompositeListKey = Symbol('CompositeList')

export interface CompositeListOptions {
  getElementsRef(): { current: Array<HTMLElement | null> }
  getLabelsRef?(): { current: Array<string | null> } | undefined
  onMapChange?(map: Map<Element, CompositeMetadata<any>>): void
}

/**
 * Registers the items rendered below the calling component, assigns each its index in DOM
 * order, and copies the elements and labels to `elementsRef` and `labelsRef`.
 */
/** The nearest composite list's registration context. */
export function useCompositeListContext(): CompositeListContextValue<any> {
  return (
    getContext<CompositeListContextValue<any> | undefined>(CompositeListKey) ??
    DEFAULT_COMPOSITE_LIST_CONTEXT
  )
}

/** A composite list another engine runs (a Toolbar's roving focus). */
export const provideCompositeListContext = (context: CompositeListContextValue<any>) =>
  setContext(CompositeListKey, context)

export function provideCompositeList(options: CompositeListOptions) {
  let tick = $state.raw(0)
  // Written without reading `tick`: a registration runs inside an effect that must not subscribe
  // to it.
  let tickCount = 0

  // Item registrations can happen without this component updating. One flush after the DOM
  // updates rebuilds the refs for the whole batch.
  const controller = new CompositeListController({
    getElementsRef: options.getElementsRef,
    getLabelsRef: options.getLabelsRef,
    onMapChange: (map) => options.onMapChange?.(map),
    requestFlush() {
      tickCount += 1
      tick = tickCount
    },
  })

  onMount(() => controller.mount())
  $effect(() => {
    void tick
    untrack(() => controller.flushIfDirty())
  })
  onDestroy(() => controller.dispose())

  setContext(CompositeListKey, controller.context)
  return controller
}

export interface UseCompositeListItemParameters<Metadata> {
  guess?: boolean | undefined
  index?: number | undefined
  label?: string | null | undefined
  metadata?: Metadata | undefined
  textRef?: { current: HTMLElement | null } | undefined
}

/**
 * Registers the element with the nearest composite list and returns its index. Pass `ref` to
 * the item's element.
 */
export function useCompositeListItem<Metadata = unknown>(
  getParams: () => UseCompositeListItemParameters<Metadata> = () => ({}),
  /** The item component's lifetime, when its other hooks share one (see `useLifetime`). */
  lifetime?: Lifetime | undefined,
) {
  const { register, unregister, subscribeMapChange, nextIndexRef } =
    getContext<CompositeListContextValue<any> | undefined>(CompositeListKey) ??
    DEFAULT_COMPOSITE_LIST_CONTEXT
  const initial = untrack(getParams)

  // Guess the index from the render order. This avoids a second render after mount for flat lists
  // rendered in DOM order; when the guess is wrong (grouped or out-of-order rendering), the flush
  // after mount corrects it.
  let guessedIndex = -1
  if (initial.index == null && initial.guess) {
    guessedIndex = nextIndexRef.current
    nextIndexRef.current += 1
  }
  let internalIndex = $state.raw(guessedIndex)

  let node: Element | null = null

  const registration = (): CompositeListRegistration<Metadata> => {
    const { metadata, index, label, textRef } = getParams()
    return {
      metadata: metadata ?? null,
      index: index ?? null,
      label,
      textRef,
    }
  }

  const ref = (element: Element | null) => {
    if (node) {
      unregister(node)
    }

    node = element

    if (node) {
      register(node, untrack(registration))
    }
  }

  // The label and metadata are part of the registration, so they register again when they change.
  let registeredOnce = false
  $effect(() => {
    const { label, metadata, index, textRef } = getParams()
    void [label, metadata, index, textRef]
    // The first run is the registration the ref made.
    if (!registeredOnce) {
      registeredOnce = true
      return
    }
    untrack(() => {
      if (node) {
        register(node, registration())
      }
    })
  })

  // Subscribed from setup rather than on mount: an item that mounts into an existing list (one a
  // filter shows again) registers from its ref, and the list's flush for that registration can run
  // before this component's mount, which would leave the item without an index.
  const unsubscribe = subscribeMapChange((map) => {
    if (untrack(getParams).index != null) {
      return
    }
    const i = node ? map.get(node)?.index : null

    if (i != null) {
      internalIndex = i
    }
  })
  if (lifetime) {
    lifetime.onTeardown(unsubscribe)
  } else {
    onDestroy(unsubscribe)
  }

  return {
    ref,
    index: {
      get value() {
        return getParams().index ?? internalIndex
      },
    },
  }
}

/** What a composite root shares with its items (upstream's `CompositeRootContext`). */
export interface CompositeRootContextValue {
  readonly highlightedIndex: number
  onHighlightedIndexChange(index: number, shouldScrollIntoView?: boolean): void
  /** Focus entered the item at `index` or an element inside it (`focus-in`). */
  onItemFocus?: ((index: number, event: unknown) => void) | undefined
  readonly highlightItemOnHover: boolean
  relayKeyboardEvent(event: KeyboardEvent): void
}

const CompositeRootKey = Symbol('CompositeRoot')

export function provideCompositeRootContext(context: CompositeRootContextValue | undefined) {
  setContext(CompositeRootKey, context)
}

/** The nearest composite root, if any. */
export function useCompositeRootContext() {
  return getContext<CompositeRootContextValue | undefined>(CompositeRootKey)
}

export interface UseCompositeRootParameters extends Pick<
  CompositeRootParams,
  | 'orientation'
  | 'loopFocus'
  | 'enableHomeAndEndKeys'
  | 'modifierKeys'
  | 'disabledIndices'
  | 'stopEventPropagation'
  | 'grid'
  | 'onLoop'
  | 'typeahead'
  | 'followStartingTabStop'
  | 'keepCaretOnPress'
> {
  /** The controlled highlighted index. */
  highlightedIndex?: number | undefined
  /** The uncontrolled initial highlighted index, read once. */
  defaultHighlightedIndex?: number | undefined
  /** Called before a different highlighted index commits; cancelable. */
  onHighlightedIndexRequest?: CompositeRootParams['onHighlightedIndexChange']
}

/**
 * Upstream's `CompositeRoot` for a part that renders its own element: the roving tab stop and
 * arrow key navigation. Render the element inside a `CompositeList` fed with
 * `controller.elementsRef` and `controller.onMapChange`, with `props` on it and `root` as its ref.
 */
export function useCompositeRoot(getParams: () => UseCompositeRootParameters) {
  const direction = useDirection()
  let internalHighlightedIndex = $state.raw(untrack(getParams).defaultHighlightedIndex ?? 0)
  const getHighlightedIndex = () => getParams().highlightedIndex ?? internalHighlightedIndex
  const root = { current: null as HTMLElement | null }
  const controller = new CompositeRootController(() => {
    const {
      highlightedIndex: _controlled,
      defaultHighlightedIndex: _default,
      onHighlightedIndexRequest,
      ...params
    } = getParams()
    return {
      stopEventPropagation: true,
      ...params,
      direction: direction.value,
      highlightedIndex: getHighlightedIndex(),
      setHighlightedIndex(index) {
        internalHighlightedIndex = index
      },
      onHighlightedIndexChange: onHighlightedIndexRequest,
      getRootElement: () => root.current,
    }
  })
  onDestroy(() => controller.dispose())

  // `disabledIndices` can change after the first registration, so the tab stop may now be on an
  // item the keys skip.
  $effect(() => {
    const { disabledIndices, highlightedIndex } = getParams()
    void [disabledIndices, internalHighlightedIndex]
    if (highlightedIndex != null) {
      return
    }
    untrack(() => controller.onDisabledIndicesChange())
  })

  provideCompositeRootContext({
    get highlightedIndex() {
      return getHighlightedIndex()
    },
    onHighlightedIndexChange: controller.onHighlightedIndexChange,
    onItemFocus: controller.onItemFocus,
    highlightItemOnHover: false,
    relayKeyboardEvent: controller.onRelayedKeyDown,
  })
  return {
    controller,
    root,
    get highlightedIndex() {
      return getHighlightedIndex()
    },
    // React's `onFocus` and `onBlur` also report focus entering and leaving a descendant, which
    // are `focusin` and `focusout` in the DOM.
    props: {
      onKeyDown: controller.onKeyDown,
      onFocusIn: controller.onFocus,
      onFocusOut: controller.onBlur,
      onPointerDown: controller.onPointerDown,
    },
  }
}

/**
 * Upstream's `useCompositeItem`: registers the element with the nearest composite list and
 * returns the roving `tabIndex` props. Call `ref` with the element.
 */
export function useCompositeItem<Metadata = unknown>(
  getMetadata?: () => Metadata,
  getOptions?: () => Pick<UseCompositeListItemParameters<Metadata>, 'guess' | 'index' | 'label'>,
) {
  const root = useCompositeRootContext()
  const item = useCompositeListItem<Metadata>(() => ({
    ...getOptions?.(),
    metadata: getMetadata?.(),
  }))
  let element: HTMLElement | null = null
  const props = $derived.by(() => {
    if (!root) {
      return {}
    }
    const { onFocus, ...itemProps } = getCompositeItemProps({
      index: item.index.value,
      highlightedIndex: root.highlightedIndex,
      highlightItemOnHover: root.highlightItemOnHover,
      onHighlightedIndexChange: root.onHighlightedIndexChange,
      onItemFocus: root.onItemFocus,
      getElement: () => element,
    })
    // React's `onFocus` also reports focus entering a descendant, which is `focusin` in the DOM.
    return { ...itemProps, onFocusIn: onFocus }
  })
  return {
    ref(next: HTMLElement | null) {
      element = next
      item.ref(next)
    },
    get props() {
      return props
    },
    /** The item's index in DOM order, `-1` until the list has registered it. */
    get index() {
      return item.index.value
    },
  }
}
