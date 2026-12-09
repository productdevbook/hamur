'use client'
import type * as React from 'react'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import { createParts } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type { BaseUIComponentProps } from '../internals/types'
import type { Field, FieldControlState } from '../field'

const Root = createParts(textareaAutosizePrimitive, textareaAutosizeTags, formControl)
  .Root as React.FC<any>

/**
 * A native textarea that grows with its text between `minRows` and `maxRows` and works with
 * [Field](https://base-ui.com/react/components/field).
 * Renders a `<textarea>` element.
 */
export const TextareaAutosize = function TextareaAutosize(props: TextareaAutosize.Props) {
  const { style } = props
  return (
    <Root
      {...props}
      authorStyle={typeof style === 'function' ? undefined : (style as Record<string, unknown>)}
    />
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<TextareaAutosize.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface TextareaAutosizeProps extends Omit<
  BaseUIComponentProps<'textarea', TextareaAutosizeState>,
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
  actionsRef?: React.RefObject<TextareaAutosize.Actions | null> | undefined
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
    | ((value: string, eventDetails: TextareaAutosize.ChangeEventDetails) => void)
    | undefined
}

export interface TextareaAutosizeState extends FieldControlState {}

export type TextareaAutosizeChangeEventReason = Field.Control.ChangeEventReason
export type TextareaAutosizeChangeEventDetails = Field.Control.ChangeEventDetails

export namespace TextareaAutosize {
  export type Props = TextareaAutosizeProps
  export type State = TextareaAutosizeState
  export type Actions = TextareaAutosizeActions
  export type ChangeEventReason = TextareaAutosizeChangeEventReason
  export type ChangeEventDetails = TextareaAutosizeChangeEventDetails
}
