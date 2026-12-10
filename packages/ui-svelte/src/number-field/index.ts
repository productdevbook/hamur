import { enableActions } from '@hamur/ui-core/action'

enableActions()

export * as NumberField from './parts/index.parts'
export type {
  NumberFieldRootProps,
  NumberFieldRootState,
  NumberFieldRootChangeEventDetails,
  NumberFieldRootChangeEventReason,
  NumberFieldRootCommitEventDetails,
  NumberFieldRootCommitEventReason,
  NumberFieldGroupProps,
  NumberFieldGroupState,
  NumberFieldIncrementProps,
  NumberFieldIncrementState,
  NumberFieldDecrementProps,
  NumberFieldDecrementState,
  NumberFieldInputProps,
  NumberFieldInputState,
  NumberFieldScrubAreaProps,
  NumberFieldScrubAreaState,
  NumberFieldScrubAreaCursorProps,
  NumberFieldScrubAreaCursorState,
} from './types'

export * as NumberFieldRootDataAttributes from './NumberFieldRootDataAttributes'
export * as NumberFieldGroupDataAttributes from './NumberFieldGroupDataAttributes'
export * as NumberFieldIncrementDataAttributes from './NumberFieldIncrementDataAttributes'
export * as NumberFieldDecrementDataAttributes from './NumberFieldDecrementDataAttributes'
export * as NumberFieldInputDataAttributes from './NumberFieldInputDataAttributes'
export * as NumberFieldScrubAreaDataAttributes from './NumberFieldScrubAreaDataAttributes'
export * as NumberFieldScrubAreaCursorDataAttributes from './NumberFieldScrubAreaCursorDataAttributes'
