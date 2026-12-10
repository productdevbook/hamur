import {
  ComboboxArrow,
  ComboboxBackdrop,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxClear,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRoot,
  ComboboxRow,
  ComboboxStatus,
  ComboboxTrigger,
} from './parts'
import { ComboboxSeparator } from './ComboboxSeparator'
import { ComboboxCollection } from './ComboboxCollection'
import { ComboboxValue } from './ComboboxValue'

export {
  ComboboxArrow,
  ComboboxBackdrop,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxClear,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRoot,
  ComboboxRow,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
  ComboboxValue,
  ComboboxCollection,
}
export type {
  ComboboxArrowState,
  ComboboxBackdropState,
  ComboboxChipRemoveState,
  ComboboxChipState,
  ComboboxChipsState,
  ComboboxClearState,
  ComboboxEmptyState,
  ComboboxGroupLabelState,
  ComboboxGroupState,
  ComboboxIconState,
  ComboboxInputGroupState,
  ComboboxInputState,
  ComboboxItemIndicatorState,
  ComboboxItemState,
  ComboboxLabelState,
  ComboboxListState,
  ComboboxPopupState,
  ComboboxPortalState,
  ComboboxPositionerState,
  ComboboxRowState,
  ComboboxStatusState,
  ComboboxTriggerState,
} from './parts'
export type { ComboboxValueState } from './ComboboxValue'
export type { ComboboxSeparatorState } from './ComboboxSeparator'
export type { ComboboxCollectionContext } from './ComboboxCollection'
export { injectComboboxRootContext } from './context'
// The hooks `autocomplete/parts` runs: another entry point cannot import the file.
export {
  injectAutocompleteDefaultInputs,
  injectAutocompleteRoot,
  provideComboboxRoot,
  toOptionalAutoHighlight,
  toOptionalBoolean,
  useComboboxValue,
} from './comboboxParts'
export type { AutocompleteRootDefaultInputs } from './comboboxParts'
export type { ComboboxRootContext, ComboboxRootStore } from './context'
export type {
  ComboboxChangeEventDetails,
  ComboboxInputValueChangeEvent,
  ComboboxItemHighlightedEvent,
  ComboboxOpenChangeEvent,
  ComboboxOpenChangeEventDetails,
  ComboboxRootActions,
  ComboboxStore,
  ComboboxValueChangeEvent,
} from './types'
export { getComboboxFilter as useComboboxFilter } from './filter'
export type { ComboboxFilterOptions } from './filter'
export { createComboboxItems } from './createItems'
export type { CreateComboboxItemsOptions } from './createItems'

/** Every part of the combobox, for `imports: [Combobox]`. */
export const Combobox = [
  ComboboxRoot,
  ComboboxLabel,
  ComboboxValue,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxTrigger,
  ComboboxList,
  ComboboxStatus,
  ComboboxPortal,
  ComboboxBackdrop,
  ComboboxPositioner,
  ComboboxPopup,
  ComboboxArrow,
  ComboboxIcon,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxChips,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxRow,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxClear,
  ComboboxSeparator,
] as const
export { provideDefaultInputs } from '../internals/defaultInputs'
