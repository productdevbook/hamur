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
import { TokenFieldInput, TokenFieldPositioner, TokenFieldRoot } from './parts'

export { TokenFieldInput, TokenFieldPositioner, TokenFieldRoot }
// The parts of the Combobox that a Token Field takes as they are: each answers to its
// `hamurTokenField*` selector too, as the Autocomplete's do.
export {
  ComboboxArrow as TokenFieldArrow,
  ComboboxCollection as TokenFieldCollection,
  ComboboxEmpty as TokenFieldEmpty,
  ComboboxGroup as TokenFieldGroup,
  ComboboxGroupLabel as TokenFieldGroupLabel,
  ComboboxItem as TokenFieldItem,
  ComboboxList as TokenFieldList,
  ComboboxPopup as TokenFieldPopup,
  ComboboxPortal as TokenFieldPortal,
  ComboboxRow as TokenFieldRow,
  ComboboxSeparator as TokenFieldSeparator,
}
export type { TokenFieldInputState, TokenFieldPositionerState } from './parts'
export type {
  ComboboxArrowState as TokenFieldArrowState,
  ComboboxEmptyState as TokenFieldEmptyState,
  ComboboxGroupLabelState as TokenFieldGroupLabelState,
  ComboboxGroupState as TokenFieldGroupState,
  ComboboxItemState as TokenFieldItemState,
  ComboboxListState as TokenFieldListState,
  ComboboxPopupState as TokenFieldPopupState,
  ComboboxPortalState as TokenFieldPortalState,
  ComboboxRowState as TokenFieldRowState,
} from '../combobox/base'
export type {
  TokenFieldItemHighlightedEvent,
  TokenFieldItemInsertEvent,
  TokenFieldOpenChangeEvent,
  TokenFieldQueryChangeEvent,
  TokenFieldRootActions,
  TokenFieldRootChangeEventDetails,
  TokenFieldRootChangeEventReason,
  TokenFieldRootInsertEventDetails,
  TokenFieldRootSubmitEventDetails,
  TokenFieldRootOpenChangeEventDetails,
  TokenFieldRootState,
  TokenFieldValueChangeEvent,
} from './types'
export type {
  TokenFieldValue,
  TokenFieldSegment,
  TokenFieldTextSegment,
  TokenFieldToken,
  TokenFieldTokenInit,
  TokenFieldSelection,
  TokenFieldTriggerProp,
  TokenFieldQuery,
  TokenFieldLabels,
  MentionInputTrigger as TokenFieldTrigger,
} from '@hamur/ui-core'
export {
  DEFAULT_TOKEN_FIELD_LABELS,
  EMPTY_TOKEN_FIELD_VALUE,
  createTokenFieldToken,
  isTokenFieldToken,
  getTokenFieldText,
} from '@hamur/ui-core'
export type { TokenFieldTokenProps } from '@hamur/ui-dom/token-field'

/** Every part of the token field, for `imports: [TokenField]`. */
export const TokenField = [
  TokenFieldRoot,
  TokenFieldInput,
  ComboboxPortal,
  TokenFieldPositioner,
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
