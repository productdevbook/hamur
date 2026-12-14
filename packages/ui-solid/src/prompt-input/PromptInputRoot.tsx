import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputStopEventDetails,
  PromptInputSubmitAction,
  PromptInputSubmitEventDetails,
  PromptInputSubmitMode,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { promptInputPrimitive, promptInputTags } from '@hamur/ui-dom/prompt-input'
import type { PromptInputActions } from '@hamur/ui-dom/prompt-input'
import type { PartProps } from '../internals/Element'
import { createParts, usePart } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'span')
}

/** The status region as the Root's last child. */
const capability: RootCapability = (instance, _options, props) => ({
  props: merge(props, {
    get children() {
      return (state: unknown) => {
        const children = props.children
        return [
          typeof children === 'function' && children.length
            ? (children as (state: unknown) => JSX.Element)(state)
            : (children as JSX.Element),
          createComponent(Status, { instance }),
        ]
      }
    },
  }),
})

export const parts = createParts(promptInputPrimitive, promptInputTags, capability)

/**
 * Groups the parts of the prompt input and sends the message: the text of the Input and the
 * files of a File Upload placed inside it.
 * Renders a `<form>` element.
 */
export function PromptInputRoot(props: PromptInputRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface PromptInputRootState {
  /**
   * The state of the reply.
   */
  status: PromptInputStatus
  /**
   * Whether the reply is pending or streaming.
   */
  busy: boolean
  /**
   * Whether the message has no text but whitespace and no files.
   */
  empty: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether a `submitAction` run is pending.
   */
  pending: boolean
}

export interface PromptInputRootProps
  extends
    PartProps<PromptInputRootState>,
    Omit<
      JSX.FormHTMLAttributes<HTMLFormElement>,
      'class' | 'style' | 'ref' | 'children' | 'onSubmit'
    > {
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
  /**
   * Called with the reason when `submitAction` fails. Without it, the error is reported with
   * `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: PromptInputRootSubmitEventDetails) => void)
    | undefined
  /**
   * The state of the reply: `submitted` and `streaming` turn the Submit into a stop button.
   * Derived from `submitAction` when not given.
   */
  status?: PromptInputStatus | undefined
  /**
   * Callback fired when the reply is stopped: a press of the Submit while busy, Escape with
   * `stopOnEscape`, or `actionsRef.current.stop()`.
   */
  onStop?: ((eventDetails: PromptInputRootStopEventDetails) => void) | undefined
  /**
   * Which keys send: `enter` (Shift+Enter breaks the line), `mod-enter` (Control or
   * Command+Enter), `none` (only the Submit), or `auto`: `enter`, and on a touch device only the
   * Submit.
   * @default 'auto'
   */
  submitMode?: PromptInputSubmitMode | undefined
  /**
   * Whether Escape in the Input stops the reply.
   * @default false
   */
  stopOnEscape?: boolean | undefined
  /**
   * The user's earlier messages, oldest first: ArrowUp at the start of the Input recalls them,
   * ArrowDown at the end goes back.
   */
  history?: readonly string[] | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts the component adds: the Submit names, the key description and the announcements.
   */
  labels?: Partial<PromptInputLabels> | undefined
  /**
   * A ref to imperative actions: `submit()`, `stop()` and `insertText(text, { replace })`.
   */
  actionsRef?: { current: PromptInputActions | null } | undefined
}

export type PromptInputRootSubmitEventReason = PromptInputSubmitEventDetails['reason']
export type PromptInputRootSubmitEventDetails = PromptInputSubmitEventDetails
export type PromptInputRootStopEventReason = PromptInputStopEventDetails['reason']
export type PromptInputRootStopEventDetails = PromptInputStopEventDetails

export namespace PromptInputRoot {
  export type Props = PromptInputRootProps
  export type State = PromptInputRootState
  export type Labels = PromptInputLabels
  export type Actions = PromptInputActions
  export type Message = PromptInputMessage
  export type SubmitEventReason = PromptInputRootSubmitEventReason
  export type SubmitEventDetails = PromptInputRootSubmitEventDetails
  export type StopEventReason = PromptInputRootStopEventReason
  export type StopEventDetails = PromptInputRootStopEventDetails
}
