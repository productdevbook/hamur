import { createComponent, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import {
  promptInputInputPrimitive,
  promptInputInputTags,
  promptInputKeyHint,
  promptInputPrimitive,
} from '@hamur/ui-dom/prompt-input'
import type {
  FieldControlChangeEventDetails,
  FieldControlChangeEventReason,
  FieldControlState,
} from '../field/FieldControl'
import { CompletionRootContext, useCompletionKeyHint } from '../internals/completion-root'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useRootInstance, useSelect } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'

const InputRoot = createParts(promptInputInputPrimitive, promptInputInputTags, formControl).Root

/**
 * The text field of the message: a textarea that grows with its text between `minRows` and
 * `maxRows`, works with [Field](https://base-ui.com/react/components/field), and is described by
 * the keys that send, rendered as its next sibling.
 * Renders a `<textarea>` element.
 */
export function PromptInputInput(props: PromptInputInputProps): JSX.Element {
  const root = useRootInstance(promptInputPrimitive, 'PromptInput')
  const hint = useSelect(root, promptInputKeyHint)
  const hintId = useBaseUiId()
  const completion = useContext(CompletionRootContext)
  const completionHint = completion ? useCompletionKeyHint(completion) : undefined
  return [
    createComponent(
      InputRoot,
      merge(props, {
        root,
        completion: completion ?? undefined,
        get authorStyle() {
          return typeof props.style === 'object' ? props.style : undefined
        },
        get 'aria-describedby'() {
          const own = (props as Record<string, unknown>)['aria-describedby'] as string | undefined
          const ids = [hint() ? hintId() : undefined, completionHint?.id(), own]
          return ids.filter(Boolean).join(' ') || undefined
        },
      }) as never,
    ),
    usePart(
      root,
      'keyHint',
      {
        id: hintId(),
        get children() {
          return hint()
        },
      },
      'span',
    ),
    completionHint?.render(),
  ] as unknown as JSX.Element
}

export interface PromptInputInputState extends FieldControlState {
  /**
   * Whether the reply is pending or streaming.
   */
  busy: boolean
  /**
   * Whether the message has no text but whitespace and no files.
   */
  empty: boolean
}

export interface PromptInputInputProps
  extends
    PartProps<PromptInputInputState>,
    Omit<
      JSX.TextareaHTMLAttributes<HTMLTextAreaElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'name' | 'value' | 'disabled' | 'rows'
    > {
  /**
   * The smallest height, in rows.
   * @default 1
   */
  minRows?: number | undefined
  /**
   * The largest height, in rows. Past it the textarea scrolls.
   * @default Infinity
   */
  maxRows?: number | undefined
  /**
   * Callback fired with the border-box height in CSS pixels after mount and after each change.
   */
  onHeightChange?: ((height: number) => void) | undefined
  /**
   * A ref to imperative actions. `updateHeight()` sizes the textarea again after its value was
   * written from script.
   */
  actionsRef?: { current: TextareaAutosizeActions | null } | undefined
  id?: string | undefined
  /**
   * Identifies the field when a form is submitted.
   * @default 'message'
   */
  name?: string | undefined
  /**
   * The value of the textarea. Use when controlled.
   */
  value?: string | number | undefined
  /**
   * The default value of the textarea. Use when uncontrolled.
   */
  defaultValue?: string | number | undefined
  disabled?: boolean | undefined
  autoFocus?: boolean | undefined
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: PromptInputInputChangeEventDetails) => void)
    | undefined
}

export type PromptInputInputChangeEventReason = FieldControlChangeEventReason
export type PromptInputInputChangeEventDetails = FieldControlChangeEventDetails

export namespace PromptInputInput {
  export type Props = PromptInputInputProps
  export type State = PromptInputInputState
  export type Actions = TextareaAutosizeActions
  export type ChangeEventReason = PromptInputInputChangeEventReason
  export type ChangeEventDetails = PromptInputInputChangeEventDetails
}
