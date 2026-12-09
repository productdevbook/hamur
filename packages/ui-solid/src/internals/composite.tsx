import {
  createContext,
  createEffect,
  createSignal,
  onCleanup,
  onSettled,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  CompositeListController,
  DEFAULT_COMPOSITE_LIST_CONTEXT,
} from '@hamur/ui-dom/popups/compositeList'
import type {
  CompositeListContextValue,
  CompositeListRegistration,
  CompositeMetadata,
} from '@hamur/ui-dom/popups/compositeList'
import { getCompositeItemProps } from '@hamur/ui-dom/popups/compositeRoot'

export type { CompositeListContextValue, CompositeListRegistration, CompositeMetadata }

const CompositeListContext = createContext<CompositeListContextValue<any> | null>(null)

/** Provides a composite list to the items below it (a Toolbar's engine). */
export const CompositeListContextProvider = CompositeListContext

/** The nearest composite list's registration context. */
export function useCompositeListContext(): CompositeListContextValue<any> {
  return useContext(CompositeListContext) ?? DEFAULT_COMPOSITE_LIST_CONTEXT
}

export interface CompositeListProps {
  elementsRef: { current: Array<HTMLElement | null> }
  labelsRef?: { current: Array<string | null> } | undefined
  onMapChange?: ((map: Map<Element, CompositeMetadata<any>>) => void) | undefined
  children?: JSX.Element
}

/**
 * Registers the items rendered below it, assigns each its index in DOM order, and copies the
 * elements and labels to `elementsRef` and `labelsRef`.
 */
export function CompositeList(props: CompositeListProps) {
  let disposed = false
  // Item registrations can happen without this component updating. One flush after the DOM
  // updates rebuilds the refs for the whole batch. A microtask rather than a signal: a
  // registration runs inside a ref, where a write would be a reactive write in an owned scope.
  const controller = new CompositeListController({
    getElementsRef: () => props.elementsRef,
    getLabelsRef: () => props.labelsRef,
    onMapChange: (map) => props.onMapChange?.(map),
    requestFlush() {
      queueMicrotask(() => {
        if (!disposed) {
          controller.flushIfDirty()
        }
      })
    },
  })

  onSettled(() => {
    untrack(() => controller.mount())
  })
  onCleanup(() => {
    disposed = true
    controller.dispose()
  })

  return <CompositeListContext value={controller.context}>{props.children}</CompositeListContext>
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
) {
  const { register, unregister, subscribeMapChange, nextIndexRef } = useCompositeListContext()
  const initial = untrack(getParams)

  // Guess the index from the render order. This avoids a second update after mount for flat lists
  // rendered in DOM order; when the guess is wrong (grouped or out-of-order rendering), the flush
  // after mount corrects it.
  let guessedIndex = -1
  if (initial.index == null && initial.guess) {
    guessedIndex = nextIndexRef.current
    nextIndexRef.current += 1
  }
  const [internalIndex, setInternalIndex] = createSignal(guessedIndex, { ownedWrite: true })

  let node: Element | null = null

  const registration = (): CompositeListRegistration<Metadata> => {
    const { metadata, index, label, textRef } = getParams()
    return { metadata: metadata ?? null, index: index ?? null, label, textRef }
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
  let first = true
  createEffect(
    () => {
      const { label, metadata, index, textRef } = getParams()
      return [label, metadata, index, textRef] as const
    },
    () => {
      // The first run is the registration the ref made.
      if (first) {
        first = false
        return
      }
      untrack(() => {
        if (node) {
          register(node, registration())
        }
      })
    },
  )

  const unsubscribe = subscribeMapChange((map) => {
    if (untrack(getParams).index != null) {
      return
    }
    const index = node ? map.get(node)?.index : null
    if (index != null) {
      setInternalIndex(index)
    }
  })
  onCleanup(() => {
    unsubscribe()
    if (node) {
      unregister(node)
      node = null
    }
  })

  return { ref, index: () => getParams().index ?? internalIndex() }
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

const CompositeRootContext = createContext<CompositeRootContextValue | null>(null)

/** Provides a composite root to the items below it; `null` hides the nearest one. */
export const CompositeRootContextProvider = CompositeRootContext

/** The nearest composite root, if any. */
export function useCompositeRootContext() {
  return useContext(CompositeRootContext)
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
  return {
    ref(next: HTMLElement | null) {
      element = next
      item.ref(next)
    },
    props: () => {
      if (!root) {
        return {}
      }
      const { onFocus, ...props } = getCompositeItemProps({
        index: item.index(),
        highlightedIndex: root.highlightedIndex,
        highlightItemOnHover: root.highlightItemOnHover,
        onHighlightedIndexChange: root.onHighlightedIndexChange,
        onItemFocus: root.onItemFocus,
        getElement: () => element,
      })
      // React's `onFocus` also reports focus entering a descendant, which is `focusin` in the DOM.
      return { ...props, onFocusIn: onFocus }
    },
    /** The item's index in DOM order, `-1` until the list has registered it. */
    index: item.index,
  }
}
