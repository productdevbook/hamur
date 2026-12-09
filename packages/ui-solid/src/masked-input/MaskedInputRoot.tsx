import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { maskedInputPrimitive, maskedInputTags } from '@hamur/ui-dom/masked-input'
import type {
  FieldRootState,
  MaskedInputChangeEventDetails,
  MaskedInputChangeEventReason,
  MaskedInputCompleteEventDetails,
  MaskedInputCompleteEventReason,
  MaskedInputFormValue,
  MaskedInputInvalidEventDetails,
  MaskedInputInvalidEventReason,
  MaskedInputMaskProp,
  MaskedInputTokens,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { LabelableRootContext, useLabelableContext } from '../internals/field'
import { createLabelable } from '../internals/labelable'
import { createParts } from '../internals/primitive'
import { formattedControl } from '../internals/primitive-form'
import type { RefInput } from '../internals/refs'

export const parts = createParts(
  maskedInputPrimitive,
  maskedInputTags,
  formattedControl,
  (props) => () => ({ hasValueChangeHandler: props.onValueChange !== undefined }),
)

/**
 * Groups the masked input and its guide, holds the raw value, and renders the hidden input the
 * form submits.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Masked Input](https://base-ui.com/react/components/masked-input)
 */
export function MaskedInputRoot(props: MaskedInputRootProps): JSX.Element {
  const content = () => createComponent(parts.Root, props as never)
  // The Input's id is the labelable scope's: a Field's, or the Root's own outside one.
  if (useLabelableContext().provided) return content()
  return createComponent(LabelableRootContext, {
    value: createLabelable(),
    get children() {
      return content()
    },
  })
}

export interface MaskedInputRootState extends FieldRootState {
  /**
   * The raw value: the slot characters in order, without literals.
   */
  value: string
  /**
   * The value formatted with the mask.
   */
  formattedValue: string
  /**
   * Whether every slot of the mask is filled.
   */
  complete: boolean
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the user must enter a value before submitting a form.
   */
  required: boolean
}

export interface MaskedInputRootProps
  extends
    PartProps<MaskedInputRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
    > {
  /**
   * The mask: a string where `9` is a digit, `a` a letter, `*` either and `\` makes the next
   * character literal; an array of literal strings and one-character RegExps; or a function of
   * the raw value returning either.
   */
  mask: MaskedInputMaskProp
  /**
   * Slot characters to add or redefine, merged over `9`, `a` and `*`. A key set to `undefined`
   * removes a default, so that character is a literal.
   */
  tokens?: MaskedInputTokens | undefined
  /**
   * The raw value, without literals.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: string | undefined
  /**
   * The raw value when the component is initially rendered, and the value a form reset restores.
   * This is the uncontrolled counterpart of `value`.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired when the raw value changes. `eventDetails.formattedValue` holds the formatted
   * text and `eventDetails.complete` whether every slot is filled.
   */
  onValueChange?:
    | ((value: string, eventDetails: MaskedInputRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired after `onValueChange` when an edit fills the last slot, or when a paste gives
   * a complete value while it already was.
   */
  onValueComplete?:
    | ((value: string, eventDetails: MaskedInputRootCompleteEventDetails) => void)
    | undefined
  /**
   * Callback fired when typed, pasted or dropped text has characters the mask rejects. The
   * `value` argument is the text with the data put in at the selection, before conforming.
   */
  onValueInvalid?:
    | ((value: string, eventDetails: MaskedInputRootInvalidEventDetails) => void)
    | undefined
  /**
   * Normalizes every incoming text before it is conformed to the mask: typed, pasted and dropped
   * data, autofill, `defaultValue` and `value`. It must be idempotent.
   */
  normalizeValue?: ((text: string) => string) | undefined
  /**
   * Whether typing replaces the slot character at the caret instead of inserting before it.
   * @default false
   */
  overwrite?: boolean | undefined
  /**
   * Whether the input shows the raw value while focused and the formatted text otherwise.
   * @default false
   */
  formatOnBlur?: boolean | undefined
  /**
   * The character the guide draws in each empty slot.
   * @default '_'
   */
  placeholderChar?: string | undefined
  /**
   * What the form submits: the raw value or the formatted text.
   * @default 'raw'
   */
  formValue?: MaskedInputFormValue | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * The `id` of the `form` element the hidden input belongs to.
   */
  form?: string | undefined
  /**
   * Whether the user must enter a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * A ref to the hidden input that holds the form value.
   */
  inputRef?: RefInput<HTMLInputElement>
}

export type MaskedInputRootChangeEventReason = MaskedInputChangeEventReason
export type MaskedInputRootChangeEventDetails = MaskedInputChangeEventDetails
export type MaskedInputRootCompleteEventReason = MaskedInputCompleteEventReason
export type MaskedInputRootCompleteEventDetails = MaskedInputCompleteEventDetails
export type MaskedInputRootInvalidEventReason = MaskedInputInvalidEventReason
export type MaskedInputRootInvalidEventDetails = MaskedInputInvalidEventDetails

export namespace MaskedInputRoot {
  export type State = MaskedInputRootState
  export type Props = MaskedInputRootProps
  export type ChangeEventReason = MaskedInputRootChangeEventReason
  export type ChangeEventDetails = MaskedInputRootChangeEventDetails
  export type CompleteEventReason = MaskedInputRootCompleteEventReason
  export type CompleteEventDetails = MaskedInputRootCompleteEventDetails
  export type InvalidEventReason = MaskedInputRootInvalidEventReason
  export type InvalidEventDetails = MaskedInputRootInvalidEventDetails
}
