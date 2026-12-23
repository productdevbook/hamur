import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import {
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  inlineCompletionPrimitive,
} from '@hamur/ui-dom/inline-completion'
import type {
  FieldControlChangeEventDetails,
  FieldControlChangeEventReason,
  FieldControlState,
} from '../field/FieldControl'
import { useCompletionKeyHint } from '../internals/completion-root'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'

const InputRoot = createParts(
  inlineCompletionInputPrimitive,
  inlineCompletionInputTags,
  formControl,
).Root

/**
 * The text field: a textarea that grows with its text and the suggestion between `minRows` and
 * `maxRows`, and works with [Field](https://base-ui.com/react/components/field). The description
 * of the keys is its next sibling.
 * Renders a `<textarea>` element.
 */
export function InlineCompletionInput(props: InlineCompletionInputProps): JSX.Element {
  const root = useRootInstance(inlineCompletionPrimitive, 'InlineCompletion')
  const hint = useCompletionKeyHint(root)
  return [
    createComponent(
      InputRoot,
      merge(props, {
        root,
        get authorStyle() {
          return typeof props.style === 'object' ? props.style : undefined
        },
        get 'aria-describedby'() {
          const own = (props as Record<string, unknown>)['aria-describedby'] as string | undefined
          return [hint.id(), own].filter(Boolean).join(' ') || undefined
        },
      }) as never,
    ),
    hint.render(),
  ] as unknown as JSX.Element
}

export interface InlineCompletionInputState extends FieldControlState {
  /**
   * Whether a suggestion is shown.
   */
  suggestion: boolean
}

export interface InlineCompletionInputProps
  extends
    PartProps<InlineCompletionInputState>,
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
  name?: string | undefined
  /**
   * The value of the field. Use when controlled.
   */
  value?: string | number | undefined
  /**
   * The default value of the field. Use when uncontrolled.
   */
  defaultValue?: string | number | undefined
  disabled?: boolean | undefined
  autoFocus?: boolean | undefined
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: InlineCompletionInputChangeEventDetails) => void)
    | undefined
}

export type InlineCompletionInputChangeEventReason = FieldControlChangeEventReason
export type InlineCompletionInputChangeEventDetails = FieldControlChangeEventDetails

export namespace InlineCompletionInput {
  export type Props = InlineCompletionInputProps
  export type State = InlineCompletionInputState
  export type Actions = TextareaAutosizeActions
  export type ChangeEventReason = InlineCompletionInputChangeEventReason
  export type ChangeEventDetails = InlineCompletionInputChangeEventDetails
}
