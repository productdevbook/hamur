'use client'
import * as React from 'react'
import {
  promptInputInputPrimitive,
  promptInputInputTags,
  promptInputKeyHint,
  promptInputPrimitive,
} from '@hamur/ui-dom/prompt-input'
import { inlineCompletionKeyHint } from '@hamur/ui-dom/inline-completion'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import { CompletionKeyHint, CompletionRootContext } from '../../internals/completion-root'
import {
  createParts,
  instanceContext,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { Field, FieldControlState } from '../../field'

const InputRoot = createParts(promptInputInputPrimitive, promptInputInputTags, formControl)
  .Root as React.FC<any>
const RootContext = instanceContext(promptInputPrimitive)
const noHint = () => ''

/**
 * The text field of the message: a textarea that grows with its text between `minRows` and
 * `maxRows`, works with [Field](https://base-ui.com/react/components/field), and is described by
 * the keys that send, rendered as its next sibling.
 * Renders a `<textarea>` element.
 */
export const PromptInputInput = function PromptInputInput(props: PromptInputInput.Props) {
  const root = useRootInstance(RootContext, 'PromptInput')
  const hint = useSelect(root, promptInputKeyHint)
  const hintId = useBaseUiId()
  const completion = React.useContext(CompletionRootContext)
  const completionHint = useSelect(
    completion ?? root,
    completion ? inlineCompletionKeyHint : noHint,
  )
  const completionHintId = useBaseUiId()
  const { style } = props
  const own = props['aria-describedby']
  const describedBy =
    [hint && hintId, completionHint && completionHintId, own].filter(Boolean).join(' ') || undefined
  return (
    <React.Fragment>
      <InputRoot
        {...props}
        aria-describedby={describedBy}
        root={root}
        completion={completion ?? undefined}
        authorStyle={typeof style === 'function' ? undefined : (style as Record<string, unknown>)}
      />
      {usePart(root, 'keyHint', { id: hintId, children: hint }, 'span')}
      {completion && <CompletionKeyHint root={completion} id={completionHintId} />}
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<PromptInputInput.Props, 'ref'> & React.RefAttributes<HTMLTextAreaElement>
>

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

export interface PromptInputInputProps extends Omit<
  BaseUIComponentProps<'textarea', PromptInputInputState>,
  'rows'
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
  actionsRef?: React.RefObject<TextareaAutosizeActions | null> | undefined
  /**
   * Identifies the field when a form is submitted.
   * @default 'message'
   */
  name?: string | undefined
  /**
   * The value of the textarea. Use when controlled.
   */
  value?: React.ComponentProps<'textarea'>['value'] | undefined
  /**
   * The default value of the textarea. Use when uncontrolled.
   */
  defaultValue?: React.ComponentProps<'textarea'>['defaultValue'] | undefined
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: PromptInputInput.ChangeEventDetails) => void)
    | undefined
}

export type PromptInputInputChangeEventReason = Field.Control.ChangeEventReason
export type PromptInputInputChangeEventDetails = Field.Control.ChangeEventDetails

export namespace PromptInputInput {
  export type Props = PromptInputInputProps
  export type State = PromptInputInputState
  export type Actions = TextareaAutosizeActions
  export type ChangeEventReason = PromptInputInputChangeEventReason
  export type ChangeEventDetails = PromptInputInputChangeEventDetails
}
