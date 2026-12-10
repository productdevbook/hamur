import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as NumberField from './index.parts'
export type { NumberFieldRootProps } from './NumberFieldRoot'
export type { NumberFieldGroupProps, NumberFieldGroupState } from './NumberFieldGroup'
export type { NumberFieldIncrementProps, NumberFieldIncrementState } from './NumberFieldIncrement'
export type { NumberFieldDecrementProps, NumberFieldDecrementState } from './NumberFieldDecrement'
export type { NumberFieldInputProps, NumberFieldInputState } from './NumberFieldInput'
export type { NumberFieldScrubAreaProps, NumberFieldScrubAreaState } from './NumberFieldScrubArea'
export type {
  NumberFieldScrubAreaCursorProps,
  NumberFieldScrubAreaCursorState,
} from './NumberFieldScrubAreaCursor'
export type {
  NumberFieldRootChangeEventDetails,
  NumberFieldRootChangeEventReason,
  NumberFieldRootCommitEventDetails,
  NumberFieldRootCommitEventReason,
  NumberFieldRootState,
} from './context'

export * as NumberFieldRootDataAttributes from './NumberFieldRootDataAttributes'
export * as NumberFieldGroupDataAttributes from './NumberFieldGroupDataAttributes'
export * as NumberFieldIncrementDataAttributes from './NumberFieldIncrementDataAttributes'
export * as NumberFieldDecrementDataAttributes from './NumberFieldDecrementDataAttributes'
export * as NumberFieldInputDataAttributes from './NumberFieldInputDataAttributes'
export * as NumberFieldScrubAreaDataAttributes from './NumberFieldScrubAreaDataAttributes'
export * as NumberFieldScrubAreaCursorDataAttributes from './NumberFieldScrubAreaCursorDataAttributes'
