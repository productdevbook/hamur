export * as TokenField from './index.parts'

export type * from './root/TokenFieldRoot'
export type * from './input/TokenFieldInput'
export type * from './positioner/TokenFieldPositioner'
export type * from './parts/TokenFieldParts'
export type {
  ComboboxCollectionProps as TokenFieldCollectionProps,
  ComboboxCollectionState as TokenFieldCollectionState,
} from '../combobox/collection/ComboboxCollection'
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

export * as TokenFieldPositionerCssVariables from '../combobox/positioner/ComboboxPositionerCssVars'
export * as TokenFieldPositionerDataAttributes from '../combobox/positioner/ComboboxPositionerDataAttributes'
export * as TokenFieldPopupDataAttributes from '../combobox/popup/ComboboxPopupDataAttributes'
export * as TokenFieldArrowDataAttributes from '../combobox/arrow/ComboboxArrowDataAttributes'
