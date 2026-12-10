import type {
  MentionInputActions,
  MentionInputChangeReason,
  MentionInputInsertEventDetails,
  MentionInputLabels,
  MentionInputQuery,
  MentionInputRootState as CoreMentionInputRootState,
  MentionInputTrigger,
} from '@hamur/ui-core'
import type { ComboboxRuntime } from '@hamur/ui-dom/popups/comboboxRuntime'
import type {
  ComboboxChangeEventDetails,
  ComboboxItemHighlightedEvent,
  ComboboxOpenChangeEventDetails,
} from '../combobox/base'

export type { MentionInputLabels, MentionInputQuery, MentionInputTrigger }

export interface MentionInputRootState extends CoreMentionInputRootState {}

export type MentionInputRootChangeEventReason = MentionInputChangeReason
export type MentionInputRootChangeEventDetails = ComboboxChangeEventDetails & {
  reason: MentionInputRootChangeEventReason
}
export type MentionInputRootOpenChangeEventDetails = ComboboxOpenChangeEventDetails
export type MentionInputRootInsertEventDetails = MentionInputInsertEventDetails
export interface MentionInputRootActions extends MentionInputActions {}

export interface MentionInputValueChangeEvent {
  value: string
  details: MentionInputRootChangeEventDetails
}
export interface MentionInputQueryChangeEvent {
  query: MentionInputQuery | null
  details: MentionInputRootChangeEventDetails
}
export interface MentionInputItemInsertEvent<Item = any> {
  value: Item
  details: MentionInputRootInsertEventDetails
}
export interface MentionInputOpenChangeEvent {
  open: boolean
  details: MentionInputRootOpenChangeEventDetails
}
export type MentionInputItemHighlightedEvent = ComboboxItemHighlightedEvent

export type MentionInputStore = ComboboxRuntime['store']
