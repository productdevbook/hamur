import { AutocompleteRoot } from './parts'
import { AutocompleteValue } from './AutocompleteValue'
import {
  ComboboxArrow,
  ComboboxBackdrop,
  ComboboxClear,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRow,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
} from '../combobox/base'

export { AutocompleteRoot, AutocompleteValue }
export type { AutocompleteValueState } from './AutocompleteValue'
// The combobox parts of the array are exported from this entry point too: an ahead-of-time
// compiler imports each directive of `imports: [Autocomplete]` from the module the array came
// from, and leaves the component uncompiled when one of them is not exported there (BN-269).
export {
  ComboboxArrow,
  ComboboxBackdrop,
  ComboboxClear,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRow,
  ComboboxSeparator,
  ComboboxStatus,
  ComboboxTrigger,
}
export type {
  AutocompleteChangeEventDetails,
  AutocompleteItemHighlightedEvent,
  AutocompleteOpenChangeEvent,
  AutocompleteOpenChangeEventDetails,
  AutocompleteRootActions,
  AutocompleteStore,
  AutocompleteValueChangeEvent,
} from './types'
export type { ComboboxFilterOptions as AutocompleteFilterOptions } from '../combobox/base'

/**
 * Every part of the autocomplete, for `imports: [Autocomplete]`: its own root and value, and the
 * combobox parts it shares, which take `hamurAutocomplete*` selectors.
 */
export const Autocomplete = [
  AutocompleteRoot,
  AutocompleteValue,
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
  ComboboxRow,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxClear,
  ComboboxSeparator,
] as const
export { provideDefaultInputs } from '../internals/defaultInputs'
