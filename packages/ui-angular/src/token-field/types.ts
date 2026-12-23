import type {
  MentionInputTrigger,
  TokenFieldActions,
  TokenFieldChangeReason,
  TokenFieldInsertEventDetails,
  TokenFieldLabels,
  TokenFieldQuery,
  TokenFieldRootState as CoreTokenFieldRootState,
  TokenFieldSubmitEventDetails,
  TokenFieldValue,
} from '@hamur/ui-core'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import type {
  ComboboxChangeEventDetails,
  ComboboxItemHighlightedEvent,
  ComboboxOpenChangeEventDetails,
} from '../combobox/base'

export type { TokenFieldLabels, TokenFieldQuery, MentionInputTrigger as TokenFieldTrigger }

export interface TokenFieldRootState extends CoreTokenFieldRootState {}

export type TokenFieldRootChangeEventReason = TokenFieldChangeReason
export type TokenFieldRootChangeEventDetails = ComboboxChangeEventDetails & {
  reason: TokenFieldRootChangeEventReason
}
export type TokenFieldRootOpenChangeEventDetails = ComboboxOpenChangeEventDetails
export type TokenFieldRootInsertEventDetails = TokenFieldInsertEventDetails
export type TokenFieldRootSubmitEventDetails = TokenFieldSubmitEventDetails
export interface TokenFieldRootActions extends TokenFieldActions {}

export interface TokenFieldValueChangeEvent {
  value: TokenFieldValue
  details: TokenFieldRootChangeEventDetails
}
export interface TokenFieldQueryChangeEvent {
  query: TokenFieldQuery | null
  details: TokenFieldRootChangeEventDetails
}
export interface TokenFieldItemInsertEvent<Item = any> {
  value: Item
  details: TokenFieldRootInsertEventDetails
}
export interface TokenFieldOpenChangeEvent {
  open: boolean
  details: TokenFieldRootOpenChangeEventDetails
}
export type TokenFieldItemHighlightedEvent = ComboboxItemHighlightedEvent

export type TokenFieldStore = ComboboxRuntime['store']
