import type {
  SearchFieldChangeEventDetails,
  SearchFieldChangeReason,
  SearchFieldInputType,
  SearchFieldLabels,
  SearchFieldSearchEventDetails,
} from '@hamur/ui-core'
import { SearchFieldInput } from './input'
import { SearchFieldClear, SearchFieldIcon, SearchFieldRoot } from './parts'

export { SearchFieldClear, SearchFieldIcon, SearchFieldInput, SearchFieldRoot }
export type { SearchFieldInputState } from './input'
export type { SearchFieldClearState, SearchFieldIconState, SearchFieldRootState } from './parts'
export type { SearchFieldInputType, SearchFieldLabels }

export type SearchFieldRootChangeEventReason = SearchFieldChangeReason
export type SearchFieldRootChangeEventDetails = SearchFieldChangeEventDetails
export type SearchFieldRootSearchEventDetails = SearchFieldSearchEventDetails

export interface SearchFieldRootValueChangeEvent {
  value: string
  details: SearchFieldRootChangeEventDetails
}

/** Every part of the search field, for `imports: [SearchField]`. */
export const SearchField = [
  SearchFieldRoot,
  SearchFieldInput,
  SearchFieldClear,
  SearchFieldIcon,
] as const
