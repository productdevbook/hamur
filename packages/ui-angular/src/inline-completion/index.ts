import type { FieldControlValueChangeEvent } from '../field/FieldControl'
import type {
  InlineCompletionAcceptEventDetails,
  InlineCompletionDismissEventDetails,
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
  TextareaAutosizeActions,
} from '@hamur/ui-core'
import { InlineCompletionInput } from './input'
import { InlineCompletionAccept, InlineCompletionGhost, InlineCompletionRoot } from './parts'

export {
  InlineCompletionAccept,
  InlineCompletionGhost,
  InlineCompletionInput,
  InlineCompletionRoot,
}
export type { InlineCompletionInputState } from './input'
export type {
  InlineCompletionAcceptState,
  InlineCompletionGhostState,
  InlineCompletionRootState,
} from './parts'
export type {
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  InlineCompletionUnit,
  TextareaAutosizeActions,
}
export type { InlineCompletionActions } from '@hamur/ui-dom/inline-completion'

export type InlineCompletionRootAcceptEventDetails = InlineCompletionAcceptEventDetails
export type InlineCompletionRootDismissEventDetails = InlineCompletionDismissEventDetails
export type InlineCompletionInputValueChangeEvent = FieldControlValueChangeEvent

/** Every part of the inline completion, for `imports: [InlineCompletion]`. */
export const InlineCompletion = [
  InlineCompletionRoot,
  InlineCompletionInput,
  InlineCompletionGhost,
  InlineCompletionAccept,
] as const
