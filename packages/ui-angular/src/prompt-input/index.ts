import type { FieldControlValueChangeEvent } from '../field/FieldControl'
import type {
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputStopEventDetails,
  PromptInputSubmitAction,
  PromptInputSubmitEventDetails,
  PromptInputSubmitMode,
  TextareaAutosizeActions,
} from '@hamur/ui-core'
import { PromptInputInput } from './input'
import { PromptInputRoot, PromptInputSubmit } from './parts'

export { PromptInputInput, PromptInputRoot, PromptInputSubmit }
export type { PromptInputInputState } from './input'
export type { PromptInputRootState, PromptInputSubmitState } from './parts'
export type {
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputSubmitAction,
  PromptInputSubmitMode,
  TextareaAutosizeActions,
}
export type { PromptInputActions } from '@hamur/ui-dom/prompt-input'

export type PromptInputRootSubmitEventDetails = PromptInputSubmitEventDetails
export type PromptInputRootStopEventDetails = PromptInputStopEventDetails
export type PromptInputInputValueChangeEvent = FieldControlValueChangeEvent

/** Every part of the prompt input, for `imports: [PromptInput]`. */
export const PromptInput = [PromptInputRoot, PromptInputInput, PromptInputSubmit] as const
