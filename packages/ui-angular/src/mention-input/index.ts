import {
  ComboboxArrow,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxRow,
  ComboboxSeparator,
} from '../combobox/base'
import { MentionInputInput, MentionInputPositioner, MentionInputRoot } from './parts'

export { MentionInputInput, MentionInputPositioner, MentionInputRoot }
// The parts of the Combobox that a Mention Input takes as they are: each answers to its
// `hamurMentionInput*` selector too, as the Autocomplete's do.
export {
  ComboboxArrow as MentionInputArrow,
  ComboboxCollection as MentionInputCollection,
  ComboboxEmpty as MentionInputEmpty,
  ComboboxGroup as MentionInputGroup,
  ComboboxGroupLabel as MentionInputGroupLabel,
  ComboboxItem as MentionInputItem,
  ComboboxList as MentionInputList,
  ComboboxPopup as MentionInputPopup,
  ComboboxPortal as MentionInputPortal,
  ComboboxRow as MentionInputRow,
  ComboboxSeparator as MentionInputSeparator,
}
export type { MentionInputInputState, MentionInputPositionerState } from './parts'
export type {
  ComboboxArrowState as MentionInputArrowState,
  ComboboxEmptyState as MentionInputEmptyState,
  ComboboxGroupLabelState as MentionInputGroupLabelState,
  ComboboxGroupState as MentionInputGroupState,
  ComboboxItemState as MentionInputItemState,
  ComboboxListState as MentionInputListState,
  ComboboxPopupState as MentionInputPopupState,
  ComboboxPortalState as MentionInputPortalState,
  ComboboxRowState as MentionInputRowState,
} from '../combobox/base'
export type {
  MentionInputItemHighlightedEvent,
  MentionInputItemInsertEvent,
  MentionInputLabels,
  MentionInputOpenChangeEvent,
  MentionInputQuery,
  MentionInputQueryChangeEvent,
  MentionInputRootActions,
  MentionInputRootChangeEventDetails,
  MentionInputRootChangeEventReason,
  MentionInputRootInsertEventDetails,
  MentionInputRootOpenChangeEventDetails,
  MentionInputRootState,
  MentionInputTrigger,
  MentionInputValueChangeEvent,
} from './types'
export { DEFAULT_MENTION_INPUT_LABELS } from '@hamur/ui-core'

/** Every part of the mention input, for `imports: [MentionInput]`. */
export const MentionInput = [
  MentionInputRoot,
  MentionInputInput,
  ComboboxPortal,
  MentionInputPositioner,
  ComboboxPopup,
  ComboboxArrow,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxCollection,
  ComboboxRow,
  ComboboxSeparator,
] as const
