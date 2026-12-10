import {
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  queuePostFlushCb,
  shallowRef,
  watch,
} from 'vue'
import type { InjectionKey, PropType, VNode } from 'vue'
import type { CompositeChangeEventDetails } from '@hamur/ui-core'
import {
  CompositeListController,
  DEFAULT_COMPOSITE_LIST_CONTEXT,
} from '@hamur/ui-dom/popups/compositeList'
import { CompositeRootController, getCompositeItemProps } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeRootParams, ModifierKey } from '@hamur/ui-dom/popups/compositeRoot'
import type { CompositeGridNavigator } from '@hamur/ui-dom/popups/gridNavigation'
import { useDirection } from './direction-provider'
import type {
  CompositeListContextValue,
  CompositeListRegistration,
  CompositeMetadata,
} from '@hamur/ui-dom/popups/compositeList'

export type { CompositeListContextValue, CompositeListRegistration, CompositeMetadata }

export const CompositeListKey: InjectionKey<CompositeListContextValue<any>> =
  Symbol('CompositeList')

/**
 * Registers the items rendered below it, assigns each its index in DOM order, and copies the
 * elements and labels to `elementsRef` and `labelsRef`.
 */
export const CompositeList = /* @__PURE__ */ defineComponent({
  name: 'CompositeList',
  props: {
    elementsRef: {
      type: Object as PropType<{ current: Array<HTMLElement | null> }>,
      required: true,
    },
    labelsRef: { type: Object as PropType<{ current: Array<string | null> }>, default: undefined },
    onMapChange: {
      type: Function as PropType<(map: Map<Element, CompositeMetadata<any>>) => void>,
      default: undefined,
    },
  },
  setup(props, { slots }) {
    const mapTick = shallowRef(0)
    // Written without reading `mapTick`: a registration runs inside a component's render effect,
    // which would otherwise subscribe to the tick and re-render at every later registration.
    let tickCount = 0

    // Item registrations can happen without this component updating. One flush after the DOM
    // updates rebuilds the refs for the whole batch.
    const controller = new CompositeListController({
      getElementsRef: () => props.elementsRef,
      getLabelsRef: () => props.labelsRef,
      onMapChange: (map) => props.onMapChange?.(map),
      requestFlush() {
        tickCount += 1
        mapTick.value = tickCount
      },
    })

    // Upstream fills the refs in a layout effect, which React runs before the layout effects of
    // the parts above the list (the list navigation's open sync in the Root). A post-flush job
    // with id -1 runs first among the callbacks of the render that mounted the list, as Vue's own
    // template refs do; `onMounted` runs after the watchers of the parts above, which then saw an
    // empty list and highlighted the first item a render later, after the initial focus.
    let disposed = false
    queuePostFlushCb(Object.assign(() => !disposed && controller.mount(), { id: -1 }))
    onMounted(() => controller.mount())
    watch(mapTick, () => controller.flushIfDirty(), { flush: 'post' })
    onBeforeUnmount(() => {
      disposed = true
      controller.dispose()
    })

    provide(CompositeListKey, controller.context)

    return () => slots.default?.()
  },
})

export interface UseCompositeListItemParameters<Metadata> {
  guess?: boolean | undefined
  index?: number | undefined
  label?: string | null | undefined
  metadata?: Metadata | undefined
  textRef?: { current: HTMLElement | null } | undefined
}

/**
 * Registers the element with the nearest `CompositeList` and returns its index.
 * Attach `ref` to the item's element.
 */
export function useCompositeListItem<Metadata = unknown>(
  getParams: () => UseCompositeListItemParameters<Metadata> = () => ({}),
) {
  const { register, unregister, subscribeMapChange, nextIndexRef } = inject(
    CompositeListKey,
    DEFAULT_COMPOSITE_LIST_CONTEXT,
  )
  const initial = getParams()

  // Guess the index from the render order. This avoids a second render after mount for flat lists
  // rendered in DOM order; when the guess is wrong (grouped or out-of-order rendering), the flush
  // after mount corrects it.
  let guessedIndex = -1
  if (initial.index == null && initial.guess) {
    guessedIndex = nextIndexRef.current
    nextIndexRef.current += 1
  }
  const internalIndex = shallowRef(guessedIndex)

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

  const ref = (value: any) => {
    const element: Element | null = value?.$el ?? value
    // Vue calls a function ref on every patch; only a different element changes the registration
    // (the watcher below re-registers a changed label or metadata).
    if (element === node) {
      return
    }
    if (node) {
      unregister(node)
    }

    node = element

    if (node) {
      register(node, registration())
    }
  }

  // The label and metadata are part of the registration, so they register again when they change.
  watch(
    () => [getParams().label, getParams().metadata, getParams().index, getParams().textRef],
    () => {
      if (node) {
        register(node, registration())
      }
    },
    { flush: 'post' },
  )

  // Subscribed from setup rather than on mount: an item that mounts into an existing list (one a
  // filter shows again) registers from its ref, and the list's flush for that registration can run
  // before this component's mounted hook, which would leave the item without an index.
  const unsubscribe = subscribeMapChange((map) => {
    if (getParams().index != null) {
      return
    }
    const i = node ? map.get(node)?.index : null

    if (i != null) {
      internalIndex.value = i
    }
  })
  onBeforeUnmount(unsubscribe)

  const index = {
    get value() {
      return getParams().index ?? internalIndex.value
    },
  }

  return { ref, index }
}

/** The nearest composite list's registration context. */
export function useCompositeListContext() {
  return inject(CompositeListKey, DEFAULT_COMPOSITE_LIST_CONTEXT)
}

/** What a composite root shares with its items (upstream's `CompositeRootContext`). */
export interface CompositeRootContextValue {
  readonly highlightedIndex: number
  onHighlightedIndexChange(index: number, shouldScrollIntoView?: boolean): void
  /** Focus entered the item at `index` or an element inside it. */
  onItemFocus(index: number, event: unknown): void
  readonly highlightItemOnHover: boolean
  relayKeyboardEvent(event: KeyboardEvent): void
}

export const CompositeRootKey: InjectionKey<CompositeRootContextValue | undefined> =
  Symbol('CompositeRoot')

/** The nearest composite root, if any. */
export function useCompositeRootContext() {
  return inject(CompositeRootKey, undefined)
}

export interface UseCompositeRootParameters {
  orientation?: CompositeRootParams['orientation']
  loopFocus?: boolean | undefined
  enableHomeAndEndKeys?: boolean | undefined
  /** @default true */
  stopEventPropagation?: boolean | undefined
  modifierKeys?: ModifierKey[] | undefined
  highlightItemOnHover?: boolean | undefined
  /** The indices roving focus skips. */
  disabledIndices?: number[] | undefined
  /** Called with the registered items whenever they change, before the root reads them. */
  onMapChange?: ((map: Map<Element, CompositeMetadata<any>>) => void) | undefined
  /** The navigator built by `gridNavigation`; without it the items are a flat list. */
  grid?: CompositeGridNavigator | undefined
  /** The index a wrap lands on. */
  onLoop?: ((event: KeyboardEvent, prevIndex: number, nextIndex: number) => number) | undefined
  /** The controlled highlighted index. */
  highlightedIndex?: number | undefined
  /**
   * The uncontrolled initial highlighted index, read once.
   * @default 0
   */
  defaultHighlightedIndex?: number | undefined
  /** Called before a different highlighted index commits; cancelable. */
  onHighlightedIndexRequest?:
    | ((index: number, eventDetails: CompositeChangeEventDetails) => void)
    | undefined
  /** Matches the items' labels as the user types. */
  typeahead?: boolean | undefined
  /** Whether the starting tab stop follows its element when items are inserted before it. */
  followStartingTabStop?: boolean | undefined
  keepCaretOnPress?: boolean | undefined
}

/**
 * Upstream's `CompositeRoot`: the roving tab stop and arrow key navigation of the items below it.
 * Call it in `setup`; render the root element with `props` merged in first, through `wrap`.
 */
export function useCompositeRoot(getParams: () => UseCompositeRootParameters) {
  const direction = useDirection()
  const rootElement = shallowRef<HTMLElement | null>(null)
  const internalHighlightedIndex = shallowRef(getParams().defaultHighlightedIndex ?? 0)
  const highlightedIndex = {
    get value() {
      return getParams().highlightedIndex ?? internalHighlightedIndex.value
    },
  }
  const controller = new CompositeRootController(() => {
    const params = getParams()
    return {
      orientation: params.orientation ?? 'both',
      loopFocus: params.loopFocus ?? true,
      enableHomeAndEndKeys: params.enableHomeAndEndKeys ?? false,
      stopEventPropagation: params.stopEventPropagation ?? true,
      modifierKeys: params.modifierKeys,
      disabledIndices: params.disabledIndices,
      direction: direction.value,
      grid: params.grid,
      onLoop: params.onLoop,
      typeahead: params.typeahead,
      followStartingTabStop: params.followStartingTabStop,
      keepCaretOnPress: params.keepCaretOnPress,
      highlightedIndex: highlightedIndex.value,
      setHighlightedIndex(index) {
        internalHighlightedIndex.value = index
      },
      onHighlightedIndexChange: params.onHighlightedIndexRequest,
      getRootElement: () => rootElement.value,
    }
  })
  onBeforeUnmount(() => controller.dispose())

  // `disabledIndices` can resolve after the first registration, so the uncontrolled tab stop may
  // now be on an item the keys skip.
  watch(
    [() => getParams().disabledIndices, () => highlightedIndex.value],
    () => {
      if (getParams().highlightedIndex == null) {
        controller.onDisabledIndicesChange()
      }
    },
    { flush: 'post' },
  )

  provide(CompositeRootKey, {
    get highlightedIndex() {
      return highlightedIndex.value
    },
    onHighlightedIndexChange: controller.onHighlightedIndexChange,
    onItemFocus: controller.onItemFocus,
    get highlightItemOnHover() {
      return getParams().highlightItemOnHover ?? false
    },
    relayKeyboardEvent: controller.onRelayedKeyDown,
  })

  return {
    rootElement,
    controller,
    /** Set on the root element; the first of its props. */
    // React's `onFocus` and `onBlur` are `focusin` and `focusout`: focus entering an item (a text
    // input selects its text) and leaving the root (typeahead ends).
    props: {
      onFocusin: controller.onFocus,
      onKeyDown: controller.onKeyDown,
      onPointerDown: controller.onPointerDown,
      get onFocusout() {
        return getParams().typeahead ? controller.onBlur : undefined
      },
    },
    setRootElement(element: HTMLElement | null) {
      if (rootElement.value !== element) {
        rootElement.value = element
      }
    },
    /** Wraps the root element in the list that registers the items. */
    wrap(node: VNode) {
      return h(
        CompositeList,
        {
          elementsRef: controller.elementsRef,
          labelsRef: getParams().typeahead ? controller.labelsRef : undefined,
          onMapChange(map: Map<Element, CompositeMetadata<any>>) {
            getParams().onMapChange?.(map)
            controller.onMapChange(map)
          },
        },
        () => node,
      )
    },
  }
}

/**
 * Upstream's `useCompositeItem`: registers the element with the nearest composite root and returns
 * the item's props (the roving `tabIndex` and highlighting). Attach `ref` to the item's element.
 */
export function useCompositeItem<Metadata = unknown>(
  getMetadata?: () => Metadata | undefined,
  getListParams?: () => Pick<UseCompositeListItemParameters<Metadata>, 'guess' | 'index' | 'label'>,
) {
  const root = useCompositeRootContext()
  const listItem = useCompositeListItem<Metadata>(() => ({
    ...getListParams?.(),
    metadata: getMetadata?.(),
  }))
  let element: HTMLElement | null = null
  return {
    ref(value: any) {
      element = value?.$el ?? value
      listItem.ref(value)
    },
    index: {
      get value() {
        return listItem.index.value
      },
    },
    getProps() {
      if (!root) {
        return {}
      }
      const { onFocus, ...props } = getCompositeItemProps({
        index: listItem.index.value,
        highlightedIndex: root.highlightedIndex,
        highlightItemOnHover: root.highlightItemOnHover,
        onHighlightedIndexChange: root.onHighlightedIndexChange,
        onItemFocus: root.onItemFocus,
        getElement: () => element,
      })
      // React's `onFocus` is `focusin`: focus anywhere inside the item.
      return { ...props, onFocusin: onFocus }
    },
  }
}
