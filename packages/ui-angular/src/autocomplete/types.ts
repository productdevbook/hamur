import type { ComboboxChangeEventDetails, ComboboxStore } from '../combobox/base'

export type {
  ComboboxChangeEventDetails as AutocompleteChangeEventDetails,
  ComboboxItemHighlightedEvent as AutocompleteItemHighlightedEvent,
  ComboboxOpenChangeEvent as AutocompleteOpenChangeEvent,
  ComboboxOpenChangeEventDetails as AutocompleteOpenChangeEventDetails,
  ComboboxRootActions as AutocompleteRootActions,
} from '../combobox/base'

export interface AutocompleteValueChangeEvent {
  value: string
  details: ComboboxChangeEventDetails
}

export type AutocompleteStore = ComboboxStore
