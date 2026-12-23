import type {
  InlineCompletionAcceptEventDetails,
  InlineCompletionDismissEventDetails,
  InlineCompletionLabels,
  InlineCompletionRequest,
  InlineCompletionSuggestionAction,
  TextareaAutosizeActions,
  ChangeEventDetails,
  FieldRootState,
} from '@hamur/ui-core'
import type { ChangeDetailsOf, PrimitiveOptions } from '@hamur/ui-core/primitive/index'
import type {
  InlineCompletionActions,
  inlineCompletionPrimitive,
} from '@hamur/ui-dom/inline-completion'
import type { HTMLAttributes, HTMLButtonAttributes, HTMLTextareaAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type InlineCompletionRootLabels = InlineCompletionLabels
export type InlineCompletionRootActions = InlineCompletionActions
export type InlineCompletionRootRequest = InlineCompletionRequest
export type InlineCompletionRootSuggestionChangeEventDetails = ChangeDetailsOf<
  PrimitiveOptions<typeof inlineCompletionPrimitive>['suggestion']
>
export type InlineCompletionRootAcceptEventDetails = InlineCompletionAcceptEventDetails
export type InlineCompletionRootDismissEventDetails = InlineCompletionDismissEventDetails
export type InlineCompletionInputChangeEventDetails = ChangeEventDetails

export interface InlineCompletionRootState {
  /** Whether a suggestion is shown. */
  suggestion: boolean
  /** Whether `suggestionAction` runs. */
  pending: boolean
  /** Whether suggestions are off. */
  disabled: boolean
}

export interface InlineCompletionRootProps
  extends
    PartProps<InlineCompletionRootState>,
    Omit<HTMLAttributes<HTMLDivElement>, keyof PartProps> {
  /** The text offered after the caret, to stream it or to ask for it on your own schedule. */
  suggestion?: string | undefined
  /** The text offered when the component is initially rendered. */
  defaultSuggestion?: string | undefined
  /** Called when the suggestion changes. */
  onSuggestionChange?:
    | ((suggestion: string, eventDetails: InlineCompletionRootSuggestionChangeEventDetails) => void)
    | undefined
  /**
   * Returns the text to offer after `request.value`, or a promise of it, with a `signal` that is
   * aborted when the text or the caret changes. A failure shows nothing.
   */
  suggestionAction?: InlineCompletionSuggestionAction | undefined
  /** How long typing pauses before a suggestion is asked for, in milliseconds. @default 300 */
  delay?: number | undefined
  /** The length of the text from which a suggestion is asked for. @default 1 */
  minLength?: number | undefined
  /** How long a suggestion stands before screen readers hear it. @default 1000 */
  announceDelay?: number | undefined
  /** Whether suggestions are off. The field keeps working. @default false */
  disabled?: boolean | undefined
  /** Called before accepted text is inserted. `eventDetails.cancel()` inserts nothing. */
  onAccept?:
    | ((text: string, eventDetails: InlineCompletionRootAcceptEventDetails) => void)
    | undefined
  /** Called when the suggestion is dismissed with Escape or `actionsRef.current.dismiss()`. */
  onDismiss?: ((eventDetails: InlineCompletionRootDismissEventDetails) => void) | undefined
  /** The texts the component adds, in English by default. An empty one is left out. */
  labels?: Partial<InlineCompletionLabels> | undefined
  /** `accept(unit)`, `dismiss()` and `request()`. */
  actionsRef?: { current: InlineCompletionActions | null } | undefined
}

export interface InlineCompletionInputState extends FieldRootState {
  /** Whether a suggestion is shown. */
  suggestion: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface InlineCompletionInputProps
  extends
    PartProps<InlineCompletionInputState>,
    Omit<
      HTMLTextareaAttributes,
      keyof PartProps | 'id' | 'name' | 'value' | 'defaultValue' | 'disabled' | 'rows'
    > {
  id?: string | undefined
  name?: string | undefined
  /** Controlled value. Pair with `onValueChange`. */
  value?: string | number | undefined
  defaultValue?: string | number | undefined
  onValueChange?:
    | ((value: string, details: InlineCompletionInputChangeEventDetails) => void)
    | undefined
  disabled?: boolean | undefined
  autofocus?: boolean | undefined
  /** The smallest height, in rows. @default 1 */
  minRows?: number | undefined
  /** The largest height, in rows. Past it the textarea scrolls. @default Infinity */
  maxRows?: number | undefined
  /** Called with the border-box height in CSS pixels after mount and after each change. */
  onHeightChange?: ((height: number) => void) | undefined
  /** `updateHeight()` sizes the textarea again after its value was written from script. */
  actionsRef?: { current: TextareaAutosizeActions | null } | undefined
}

export interface InlineCompletionGhostState {
  /** Whether a suggestion is shown. */
  suggestion: boolean
}

export interface InlineCompletionGhostProps
  extends
    PartProps<InlineCompletionGhostState>,
    Omit<HTMLAttributes<HTMLDivElement>, keyof PartProps | 'children'> {}

export type InlineCompletionAcceptState = InlineCompletionGhostState

export interface InlineCompletionAcceptProps
  extends PartProps<InlineCompletionAcceptState>, Omit<HTMLButtonAttributes, keyof PartProps> {}
