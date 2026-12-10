import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TextareaAutosizeActions } from '@hamur/ui-core'
import { textareaAutosizePrimitive, textareaAutosizeTags } from '@hamur/ui-dom/textarea-autosize'
import type {
  FieldControlChangeEventDetails,
  FieldControlChangeEventReason,
  FieldControlState,
} from '../field/FieldControl'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'

const Root = createParts(textareaAutosizePrimitive, textareaAutosizeTags, formControl).Root

/**
 * A native textarea that grows with its text between `minRows` and `maxRows` and works with
 * [Field](https://base-ui.com/react/components/field).
 * Renders a `<textarea>` element.
 */
export function TextareaAutosize(props: TextareaAutosizeProps): JSX.Element {
  return createComponent(
    Root,
    merge(props, {
      get authorStyle() {
        return typeof props.style === 'object' ? props.style : undefined
      },
    }) as never,
  )
}

export interface TextareaAutosizeState extends FieldControlState {}

export interface TextareaAutosizeProps
  extends
    PartProps<TextareaAutosizeState>,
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
    | ((value: string, eventDetails: TextareaAutosizeChangeEventDetails) => void)
    | undefined
}

export type TextareaAutosizeChangeEventReason = FieldControlChangeEventReason
export type TextareaAutosizeChangeEventDetails = FieldControlChangeEventDetails

export namespace TextareaAutosize {
  export type Props = TextareaAutosizeProps
  export type State = TextareaAutosizeState
  export type Actions = TextareaAutosizeActions
  export type ChangeEventReason = TextareaAutosizeChangeEventReason
  export type ChangeEventDetails = TextareaAutosizeChangeEventDetails
}
