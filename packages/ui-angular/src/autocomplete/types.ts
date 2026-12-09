import type { ComboboxChangeEventDetails, ComboboxStore } from '../combobox'

export type {
  ComboboxChangeEventDetails as AutocompleteChangeEventDetails,
  ComboboxItemHighlightedEvent as AutocompleteItemHighlightedEvent,
  ComboboxOpenChangeEvent as AutocompleteOpenChangeEvent,
  ComboboxOpenChangeEventDetails as AutocompleteOpenChangeEventDetails,
  ComboboxRootActions as AutocompleteRootActions,
} from '../combobox'

export interface AutocompleteValueChangeEvent {
  value: string
  details: ComboboxChangeEventDetails
}

export type AutocompleteStore = ComboboxStore
