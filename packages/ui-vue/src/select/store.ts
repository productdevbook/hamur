import {
  hasNullItemLabel,
  hasSelectedValue as selectHasSelectedValue,
  isItemValueSelected,
} from '@hamur/ui-core'
import { popupStoreSelectors } from '@hamur/ui-dom/popups/store'
import { valuePopupSelectors } from '../valuePopup'
import type { ValuePopupContext, ValuePopupState } from '../valuePopup'
import type { SelectChangeEventDetails, SelectOpenChangeEventDetails } from './index'

export type SelectState = ValuePopupState & {
  items: unknown
  highlightItemOnHover: boolean
  itemToStringValue: ((item: any) => string) | undefined

  // Root values every item reads, combined so each item needs a single subscription for them.
  itemRoot: {
    props: Record<string, any>
    multiple: boolean
    disabled: boolean
    readOnly: boolean
    isItemEqualToValue: (itemValue: any, selectedValue: any) => boolean
  }
  listElement: HTMLElement | null

  scrollUpArrowVisible: boolean
  scrollDownArrowVisible: boolean

  hasScrollArrows: boolean
}

/** Non-reactive values shared with the select parts. */
export type SelectStoreContext = ValuePopupContext<SelectOpenChangeEventDetails> & {
  readonly popupRef: { current: HTMLElement | null }
  readonly scrollHandlerRef: { current: ((element: HTMLElement) => void) | null }
  readonly scrollArrowsMountedCountRef: { current: number }
  readonly valueRef: { current: HTMLElement | null }
  readonly typingRef: { current: boolean }
  readonly selectionRef: {
    current: { allowUnselectedMouseUp: boolean; allowSelectedMouseUp: boolean; dragY: number }
  }
  readonly firstItemTextRef: { current: HTMLElement | null }
  readonly selectedItemTextRef: { current: HTMLElement | null }
  readonly alignItemWithTriggerActiveRef: { current: boolean }
  readonly initialValueRef: { current: any }

  isItemEqualToValue: SelectState['isItemEqualToValue']
  setValue: (nextValue: any, eventDetails: SelectChangeEventDetails) => void
  handleScrollArrowVisibility: (scroller: HTMLElement) => void
}

export const selectors = {
  ...valuePopupSelectors,
  items: (state: SelectState) => state.items,
  hasNullItemLabel: (state: SelectState, enabled: boolean) =>
    enabled ? hasNullItemLabel(state.items as any) : false,
  multiple: (state: SelectState) => state.selectionMode === 'multiple',
  highlightItemOnHover: (state: SelectState) => state.highlightItemOnHover,

  hasSelectedValue: (state: SelectState) =>
    selectHasSelectedValue(state.selectedValue, state.selectionMode, state.itemToStringValue),

  // `open` is the effective open state, so a controlled `open` prop counts.
  isActiveWhileOpen: (state: SelectState, index: number) =>
    popupStoreSelectors.open(state) && state.activeIndex === index,

  // The value is the source of truth: a stale `selectedIndex` (e.g. the controlled
  // value changes while the popup is open, where the index sync is deferred) must not
  // keep a previously selected item marked as selected.
  isSelected: (state: SelectState, itemValue: any) =>
    isItemValueSelected(
      state.selectedValue,
      itemValue,
      state.selectionMode === 'multiple',
      state.isItemEqualToValue,
    ),
  isSelectedByFocus: (state: SelectState, index: number) => state.selectedIndex === index,

  itemRoot: (state: SelectState) => state.itemRoot,

  scrollUpArrowVisible: (state: SelectState) => state.scrollUpArrowVisible,
  scrollDownArrowVisible: (state: SelectState) => state.scrollDownArrowVisible,

  hasScrollArrows: (state: SelectState) => state.hasScrollArrows,
}
