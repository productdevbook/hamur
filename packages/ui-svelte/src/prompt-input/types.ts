import type {
  ChangeEventDetails,
  FieldRootState,
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputStopEventDetails,
  PromptInputSubmitAction,
  PromptInputSubmitEventDetails,
  PromptInputSubmitFunction,
  PromptInputSubmitMode,
  TextareaAutosizeActions,
} from '@hamur/ui-core'
import type { PromptInputActions } from '@hamur/ui-dom/prompt-input'
import type {
  HTMLButtonAttributes,
  HTMLFormAttributes,
  HTMLTextareaAttributes,
} from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type PromptInputRootLabels = PromptInputLabels
export type PromptInputRootActions = PromptInputActions
export type PromptInputRootMessage = PromptInputMessage
export type PromptInputRootSubmitEventReason = PromptInputSubmitEventDetails['reason']
export type PromptInputRootSubmitEventDetails = PromptInputSubmitEventDetails
export type PromptInputRootStopEventReason = PromptInputStopEventDetails['reason']
export type PromptInputRootStopEventDetails = PromptInputStopEventDetails
export type PromptInputInputChangeEventDetails = ChangeEventDetails

export interface PromptInputRootState {
  /** The state of the reply. */
  status: PromptInputStatus
  /** Whether the reply is pending or streaming. */
  busy: boolean
  /** Whether the message has no text but whitespace and no files. */
  empty: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether a `submitAction` run is pending. */
  pending: boolean
}

export interface PromptInputRootProps
  extends PartProps<PromptInputRootState>, Omit<HTMLFormAttributes, keyof PartProps | 'onsubmit'> {
  /**
   * Callback fired when a message is sent, with its text and files. Call
   * `eventDetails.cancel()` to keep the draft.
   */
  onSubmit?:
    | ((message: PromptInputMessage, eventDetails: PromptInputRootSubmitEventDetails) => void)
    | undefined
  /**
   * An async function run after `onSubmit` with the message and the details, which carry a
   * `signal` a stop aborts. While its promise is pending, the status is `submitted`; when it
   * rejects, the message is put back into an empty field.
   */
  submitAction?: PromptInputSubmitAction | undefined
  /** Called with the reason when `submitAction` fails. Without it, the error is reported. */
  onActionError?:
    | ((error: unknown, eventDetails: PromptInputRootSubmitEventDetails) => void)
    | undefined
  /**
   * The state of the reply: `submitted` and `streaming` turn the Submit into a stop button.
   * Derived from `submitAction` when not given.
   */
  status?: PromptInputStatus | undefined
  /** Callback fired when the reply is stopped. */
  onStop?: ((eventDetails: PromptInputRootStopEventDetails) => void) | undefined
  /**
   * Which keys send: `enter`, `mod-enter`, `none`, or `auto`: `enter`, and on a touch device
   * only the Submit.
   * @default 'auto'
   */
  submitMode?: PromptInputSubmitMode | undefined
  /** Whether Escape in the Input stops the reply. @default false */
  stopOnEscape?: boolean | undefined
  /** The user's earlier messages, oldest first, which ArrowUp and ArrowDown recall. */
  history?: readonly string[] | undefined
  /** Whether the component should ignore user interaction. @default false */
  disabled?: boolean | undefined
  /** The texts the component adds: the Submit names, the key description and the announcements. */
  labels?: Partial<PromptInputLabels> | undefined
  /** `submit()`, `stop()` and `insertText(text, { replace })`. */
  actionsRef?: { current: PromptInputActions | null } | undefined
}

export interface PromptInputInputState extends FieldRootState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the reply is pending or streaming. */
  busy: boolean
  /** Whether the message has no text but whitespace and no files. */
  empty: boolean
}

export interface PromptInputInputProps
  extends
    PartProps<PromptInputInputState>,
    Omit<
      HTMLTextareaAttributes,
      keyof PartProps | 'id' | 'name' | 'value' | 'defaultValue' | 'disabled' | 'rows'
    > {
  id?: string | undefined
  /** Identifies the field when a form is submitted. @default 'message' */
  name?: string | undefined
  /** Controlled value. Pair with `onValueChange`. */
  value?: string | number | undefined
  defaultValue?: string | number | undefined
  onValueChange?: ((value: string, details: PromptInputInputChangeEventDetails) => void) | undefined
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

export interface PromptInputSubmitState {
  /** What a press does: `send`, or `stop` while the reply is pending or streaming. */
  action: PromptInputSubmitFunction
  /** Whether the reply is pending or streaming. */
  busy: boolean
  /** Whether a press does nothing: nothing to send, or nothing to stop. */
  disabled: boolean
}

export interface PromptInputSubmitProps
  extends
    PartProps<PromptInputSubmitState>,
    Omit<HTMLButtonAttributes, keyof PartProps | 'type' | 'disabled'> {
  /** Whether sending is blocked, by Enter too: while files upload, for example. @default false */
  disabled?: boolean | undefined
}
