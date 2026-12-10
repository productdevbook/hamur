import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as Combobox from './parts/index.parts'
export type {
  ComboboxRootProps,
  ComboboxRootActions,
  ComboboxLabelProps,
  ComboboxValueProps,
  ComboboxInputProps,
  ComboboxInputState,
  ComboboxInputGroupProps,
  ComboboxInputGroupState,
  ComboboxTriggerProps,
  ComboboxTriggerState,
  ComboboxListProps,
  ComboboxListState,
  ComboboxStatusProps,
  ComboboxPortalProps,
  ComboboxBackdropProps,
  ComboboxBackdropState,
  ComboboxPositionerProps,
  ComboboxPositionerState,
  ComboboxPopupProps,
  ComboboxPopupState,
  ComboboxArrowProps,
  ComboboxArrowState,
  ComboboxIconProps,
  ComboboxGroupProps,
  ComboboxGroupLabelProps,
  ComboboxItemProps,
  ComboboxItemState,
  ComboboxItemIndicatorProps,
  ComboboxItemIndicatorState,
  ComboboxChipsProps,
  ComboboxChipProps,
  ComboboxChipState,
  ComboboxChipRemoveProps,
  ComboboxChipRemoveState,
  ComboboxRowProps,
  ComboboxCollectionProps,
  ComboboxEmptyProps,
  ComboboxClearProps,
  ComboboxClearState,
  ComboboxSeparatorProps,
  ComboboxSeparatorState,
  ComboboxChangeEventDetails,
  ComboboxHighlightEventDetails,
  ComboboxOpenChangeEventDetails,
} from './types'
export type { UseComboboxFilterOptions } from './filter'
export type { ComboboxStore, ComboboxStoreState } from './rootContext'
export { useComboboxRootContext } from './rootContext'
export {
  useComboboxChipContext,
  useComboboxDerivedItemsContext,
  useComboboxGroupContext,
  useComboboxItemContext,
  useComboboxPortalContext,
  useComboboxPositionerContext,
} from './comboboxParts.svelte'
export { useComboboxFilter, useFilteredItems, createComboboxItems } from './filter'
export const ComboboxSeparatorDataAttributes = { orientation: 'data-orientation' } as const
export const ComboboxInputDataAttributes = {
  popupSide: 'data-popup-side',
  listEmpty: 'data-list-empty',
} as const
