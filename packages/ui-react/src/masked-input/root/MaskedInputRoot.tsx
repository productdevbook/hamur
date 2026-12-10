'use client'
import * as React from 'react'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { maskedInputPrimitive, maskedInputTags } from '@hamur/ui-dom/masked-input'
import type { MaskedInputFormValue, MaskedInputMaskProp, MaskedInputTokens } from '@hamur/ui-core'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { createParts } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { LabelableProvider } from '../../internals/labelable-provider/LabelableProvider'
import { NOOP } from '../../internals/noop'

export const parts = createParts(maskedInputPrimitive, maskedInputTags, formControl)

function HiddenInput(props: { inputRef: React.Ref<HTMLInputElement> | undefined }) {
  const { validation } = useFieldRootContext()
  const ref = useMergedRefs(props.inputRef, validation.inputRef)
  return <parts.Input ref={ref} onChange={NOOP} />
}

/**
 * Groups the masked input and its guide, holds the raw value, and renders the hidden input the
 * form submits.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Masked Input](https://base-ui.com/react/components/masked-input)
 */
export const MaskedInputRoot = function MaskedInputRoot(props: MaskedInputRoot.Props) {
  const { inputRef, children, ...rest } = props
  const { registerControlId } = useLabelableContext()
  // A change renders the Root even when its parts already wait for a render scheduled elsewhere.
  const [, renderAgain] = React.useReducer((count: number) => count + 1, 0)
  const onValueChange: MaskedInputRoot.Props['onValueChange'] = (value, details) => {
    renderAgain()
    props.onValueChange?.(value, details)
  }
  const root = (
    <parts.Root
      {...({ ...rest, onValueChange } as object)}
      hasValueChangeHandler={props.onValueChange !== undefined}
    >
      {children}
      <HiddenInput inputRef={inputRef} />
    </parts.Root>
  )
  // The Input's id is the labelable scope's: a Field's, or the Root's own outside one.
  return registerControlId === NOOP ? <LabelableProvider>{root}</LabelableProvider> : root
} as unknown as React.ForwardRefExoticComponent<
  Omit<MaskedInputRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface MaskedInputRootProps extends Omit<
  BaseUIComponentProps<'div', MaskedInputRootState>,
  'onChange' | 'defaultValue'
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
    | ((value: string, eventDetails: MaskedInputRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired after `onValueChange` when an edit fills the last slot, or when a paste gives
   * a complete value while it already was.
   */
  onValueComplete?:
    | ((value: string, eventDetails: MaskedInputRoot.CompleteEventDetails) => void)
    | undefined
  /**
   * Callback fired when typed, pasted or dropped text has characters the mask rejects. The
   * `value` argument is the text with the data put in at the selection, before conforming.
   */
  onValueInvalid?:
    | ((value: string, eventDetails: MaskedInputRoot.InvalidEventDetails) => void)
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
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type MaskedInputRootChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.formReset
  | typeof REASONS.none
export type MaskedInputRootChangeEventDetails =
  BaseUIChangeEventDetails<MaskedInputRoot.ChangeEventReason> & {
    formattedValue: string
    complete: boolean
  }
export type MaskedInputRootCompleteEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputPaste
export type MaskedInputRootCompleteEventDetails =
  BaseUIGenericEventDetails<MaskedInputRoot.CompleteEventReason> & { formattedValue: string }
export type MaskedInputRootInvalidEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputPaste
export type MaskedInputRootInvalidEventDetails =
  BaseUIGenericEventDetails<MaskedInputRoot.InvalidEventReason>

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
