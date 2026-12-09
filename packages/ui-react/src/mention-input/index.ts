export * as MentionInput from './index.parts'

export type * from './root/MentionInputRoot'
export type * from './input/MentionInputInput'
export type * from './positioner/MentionInputPositioner'
export type * from './parts/MentionInputParts'
export type {
  ComboboxCollectionProps as MentionInputCollectionProps,
  ComboboxCollectionState as MentionInputCollectionState,
} from '../combobox/collection/ComboboxCollection'
export type { MentionInputQuery, MentionInputTrigger, MentionInputLabels } from '@hamur/ui-core'
export { DEFAULT_MENTION_INPUT_LABELS } from '@hamur/ui-core'

export * as MentionInputPositionerCssVariables from '../combobox/positioner/ComboboxPositionerCssVars'
export * as MentionInputPositionerDataAttributes from '../combobox/positioner/ComboboxPositionerDataAttributes'
export * as MentionInputPopupDataAttributes from '../combobox/popup/ComboboxPopupDataAttributes'
export * as MentionInputArrowDataAttributes from '../combobox/arrow/ComboboxArrowDataAttributes'
