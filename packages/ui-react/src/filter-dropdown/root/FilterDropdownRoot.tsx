'use client'
import * as React from 'react'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'
import { useStableCallback } from '@hamur/ui-utils/useStableCallback'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import {
  FilterDropdownController,
  isAutoHighlightEnabled,
  resolveFilterQuery,
} from '@hamur/ui-dom/popups/filterDropdown'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useItemRegistry } from '../../internals/useItemRegistry'
import {
  FilterDropdownRootContext,
  FilterDropdownItemContext,
  FilterDropdownValueContext,
} from './FilterDropdownRootContext'
import type {
  FilterDropdownItemRegistration,
  FilterDropdownFilter,
  FilterDropdownRoot as FilterDropdownRootNamespace,
} from './FilterDropdownRootContext'
import { FilterDropdownStore } from '../store'

/**
 * Holds the filter query, matches it against the registered items, and publishes the result. The
 * host owns list navigation; this root moves the highlight through `setActiveIndex`.
 *
 * @internal
 */
export function FilterDropdownRoot(props: FilterDropdownRoot.Props): React.JSX.Element {
  const {
    children,
    open,
    disabled = false,
    openedByKeyboard = false,
    locale,
    value,
    query,
    onValueChange,
    filter,
    autoHighlight = false,
    triggerId: triggerIdProp,
    listRef,
    getActiveIndex,
    setActiveIndex,
    focusOwnerRef: focusOwnerRefProp,
  } = props

  const parentItemContext = React.useContext(FilterDropdownItemContext)

  const [renderedListId, setRenderedListId] = React.useState<string | undefined>(undefined)
  const [inputFocusVisible, setInputFocusVisible] = React.useState(openedByKeyboard)
  const [keyboardModality, setKeyboardModality] = React.useState(openedByKeyboard)
  const [previousOpenedByKeyboard, setPreviousOpenedByKeyboard] = React.useState(openedByKeyboard)

  // Both reset when the host reports a new value; doing it during render skips an extra commit.
  if (openedByKeyboard !== previousOpenedByKeyboard) {
    setPreviousOpenedByKeyboard(openedByKeyboard)
    setInputFocusVisible(openedByKeyboard)
    setKeyboardModality(openedByKeyboard)
  }

  const {
    items: registeredItems,
    registerItem: registerInRegistry,
    liveItems,
  } = useItemRegistry<symbol, FilterDropdownItemRegistration>()

  const defaultId = useBaseUiId()
  const store = useRefWithInit(() => new FilterDropdownStore()).current

  // The count is published as items register, not with the next registry snapshot, so a
  // `Menu.Empty` mounting alongside the items never reads a stale zero.
  const registerItem = useStableCallback((id: symbol, item: FilterDropdownItemRegistration) => {
    const unregister = registerInRegistry(id, item)
    store.set('registeredItemCount', liveItems.size)
    return () => {
      unregister()
      store.set('registeredItemCount', liveItems.size)
    }
  })

  const fallbackFocusOwnerRef = React.useRef<HTMLElement | null>(null)
  const focusOwnerRef = focusOwnerRefProp ?? fallbackFocusOwnerRef
  const autoHighlightEnabled = isAutoHighlightEnabled(
    open,
    autoHighlight,
    resolveFilterQuery({ query, value, filter, locale }).filterQuery,
  )
  // React 17 resolves generated ids in an effect, so they must be read live rather than captured
  // in a state initializer.
  const defaultListId = defaultId ? `${defaultId}-list` : undefined
  const listId = (renderedListId ?? defaultListId) || undefined
  // The host owns the trigger. `null` and `''` both mean no element carries an id to point at.
  const triggerId = triggerIdProp || undefined

  const controller = useRefWithInit(
    () =>
      new FilterDropdownController(store, liveItems as Map<symbol, FilterDropdownItemRegistration>),
  ).current

  const handleValueChange = useStableCallback(
    (nextValue: string, eventDetails: FilterDropdownRoot.ChangeEventDetails) => {
      onValueChange?.(nextValue, eventDetails)
      controller.handleValueChange(eventDetails, autoHighlight, setActiveIndex)
    },
  )

  const handleItemsChange = useStableCallback((previousItems: readonly (HTMLElement | null)[]) => {
    controller.handleItemsChange(previousItems, listRef.current, {
      getActiveIndex,
      setActiveIndex,
      autoHighlightEnabled,
    })
  })

  // Re-runs on the registry snapshot published once every item in the commit has registered,
  // and on the committed query, because a controlled consumer can reject a proposed change. It
  // reads the live registry so items registered in this commit count before their snapshot.
  useIsoLayoutEffect(() => {
    controller.run({
      open,
      query,
      value,
      filter,
      locale,
      autoHighlight,
      getActiveIndex,
      setActiveIndex,
    })
  }, [
    controller,
    open,
    query,
    value,
    filter,
    locale,
    autoHighlight,
    registeredItems,
    setActiveIndex,
    getActiveIndex,
  ])

  const contextValue: FilterDropdownRootContext = React.useMemo(
    () => ({
      open,
      disabled,
      inputFocusVisible,
      setInputFocusVisible,
      keyboardModality,
      setKeyboardModality,
      autoHighlight,
      triggerId,
      defaultListId,
      listId,
      setRenderedListId,
      focusOwnerRef,
      setActiveIndex,
      onItemsChange: handleItemsChange,
      onValueChange: handleValueChange,
    }),
    [
      open,
      disabled,
      inputFocusVisible,
      keyboardModality,
      autoHighlight,
      triggerId,
      defaultListId,
      listId,
      focusOwnerRef,
      setActiveIndex,
      handleItemsChange,
      handleValueChange,
    ],
  )

  const itemContextValue: FilterDropdownItemContext = React.useMemo(
    () => ({
      parent: parentItemContext,
      store,
      registerItem,
      listRef,
    }),
    [parentItemContext, store, registerItem, listRef],
  )

  return (
    <FilterDropdownItemContext.Provider value={itemContextValue}>
      <FilterDropdownRootContext.Provider value={contextValue}>
        <FilterDropdownValueContext.Provider value={query ?? value}>
          {children}
        </FilterDropdownValueContext.Provider>
      </FilterDropdownRootContext.Provider>
    </FilterDropdownItemContext.Provider>
  )
}

export interface FilterDropdownRootProps {
  children?: React.ReactNode
  /**
   * Whether the popup is currently open.
   */
  open: boolean
  /** Whether the filter controls should be disabled. */
  disabled?: boolean | undefined
  /** Whether the popup opened from the keyboard, so the input starts with its focus ring. */
  openedByKeyboard?: boolean | undefined
  /**
   * Locale used for filtering comparisons.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The filter input value.
   */
  value: string
  /**
   * Query used for filtering when it differs from the input value, such as while closing.
   */
  query?: string | undefined
  /**
   * Event handler called when the filter input value changes.
   */
  onValueChange?:
    | ((value: string, eventDetails: FilterDropdownRootNamespace.ChangeEventDetails) => void)
    | undefined
  /**
   * Custom filter logic used when filtering items. Pass `null` to turn filtering off.
   */
  filter?: FilterDropdownFilter | null | undefined
  /** Whether the first matching item should be highlighted automatically. */
  autoHighlight?: boolean | 'always' | undefined
  /**
   * ID of a trigger rendered outside this root, which cannot register itself through the context.
   */
  triggerId?: string | null | undefined
  /**
   * The host's DOM-ordered list of item elements.
   */
  listRef: React.RefObject<Array<HTMLElement | null>>
  /**
   * Reads the host's highlighted index.
   */
  getActiveIndex: () => number | null
  /**
   * Moves the host's highlight.
   */
  setActiveIndex: (index: number | null) => void
  /**
   * The host's ref for the input, which holds real focus while the list is navigated virtually.
   */
  focusOwnerRef?: React.RefObject<HTMLElement | null> | undefined
}

export namespace FilterDropdownRoot {
  export type Props = FilterDropdownRootProps
  export type ChangeEventReason = FilterDropdownRootNamespace.ChangeEventReason
  export type ChangeEventDetails = FilterDropdownRootNamespace.ChangeEventDetails
}
