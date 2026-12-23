'use client'
import * as React from 'react'
import {
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  inlineCompletionKeyHint,
  inlineCompletionPrimitive,
} from '@hamur/ui-dom/inline-completion'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import { CompletionKeyHint } from '../../internals/completion-root'
import { createParts, instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { Field, FieldControlState } from '../../field'

const InputRoot = createParts(
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  formControl,
).Root as React.FC<any>
const RootContext = instanceContext(inlineCompletionPrimitive)

/**
 * The text field: a textarea that grows with its text and the suggestion between `minRows` and
 * `maxRows`, and works with [Field](https://base-ui.com/react/components/field). Render an
 * `<input>` in its place for a single line. The description of the keys is its next sibling.
 * Renders a `<textarea>` element.
 */
export const InlineCompletionInput = function InlineCompletionInput(
  props: InlineCompletionInput.Props,
) {
  const root = useRootInstance(RootContext, 'InlineCompletion')
  const hint = useSelect(root, inlineCompletionKeyHint)
  const hintId = useBaseUiId()
  const { style, render } = props
  const own = props['aria-describedby']
  const describedBy = hint ? [hintId, own].filter(Boolean).join(' ') : own
  return (
    <React.Fragment>
      <InputRoot
        {...props}
        aria-describedby={describedBy}
        root={root}
        multiline={!(React.isValidElement(render) && render.type === 'input')}
        authorStyle={typeof style === 'function' ? undefined : (style as Record<string, unknown>)}
      />
      <CompletionKeyHint root={root} id={hintId} />
    </React.Fragment>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<InlineCompletionInput.Props, 'ref'> &
    React.RefAttributes<HTMLTextAreaElement | HTMLInputElement>
>

export interface InlineCompletionInputState extends FieldControlState {
  /**
   * Whether a suggestion is shown.
   */
  suggestion: boolean
}

export interface InlineCompletionInputProps extends Omit<
  BaseUIComponentProps<'textarea', InlineCompletionInputState>,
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
   * The value of the field. Use when controlled.
   */
  value?: React.ComponentProps<'textarea'>['value'] | undefined
  /**
   * The default value of the field. Use when uncontrolled.
   */
  defaultValue?: React.ComponentProps<'textarea'>['defaultValue'] | undefined
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: InlineCompletionInput.ChangeEventDetails) => void)
    | undefined
}

export type InlineCompletionInputChangeEventReason = Field.Control.ChangeEventReason
export type InlineCompletionInputChangeEventDetails = Field.Control.ChangeEventDetails

export namespace InlineCompletionInput {
  export type Props = InlineCompletionInputProps
  export type State = InlineCompletionInputState
  export type Actions = TextareaAutosizeActions
  export type ChangeEventReason = InlineCompletionInputChangeEventReason
  export type ChangeEventDetails = InlineCompletionInputChangeEventDetails
}
