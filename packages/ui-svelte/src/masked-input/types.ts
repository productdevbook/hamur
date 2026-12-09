import type { Snippet } from 'svelte'
import type { HTMLInputAttributes } from 'svelte/elements'
import type {
  MaskedInputChangeEventDetails,
  MaskedInputChangeEventReason,
  MaskedInputCompleteEventDetails,
  MaskedInputCompleteEventReason,
  MaskedInputFormValue,
  MaskedInputGuideState,
  MaskedInputInvalidEventDetails,
  MaskedInputInvalidEventReason,
  MaskedInputMaskProp,
  MaskedInputRootState,
  MaskedInputTokens,
  MaskedInputType,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { MaskedInputGuideState, MaskedInputRootState }
export type MaskedInputInputState = MaskedInputRootState
export type MaskedInputRootChangeEventReason = MaskedInputChangeEventReason
export type MaskedInputRootChangeEventDetails = MaskedInputChangeEventDetails
export type MaskedInputRootCompleteEventReason = MaskedInputCompleteEventReason
export type MaskedInputRootCompleteEventDetails = MaskedInputCompleteEventDetails
export type MaskedInputRootInvalidEventReason = MaskedInputInvalidEventReason
export type MaskedInputRootInvalidEventDetails = MaskedInputInvalidEventDetails

export interface MaskedInputRootProps extends PartProps<MaskedInputRootState> {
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
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** The `id` of the `form` element the hidden input belongs to. */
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
  /** A ref to the hidden input that holds the form value. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface MaskedInputInputProps
  extends
    PartProps<MaskedInputInputState>,
    Omit<
      HTMLInputAttributes,
      | keyof PartProps
      | 'id'
      | 'type'
      | 'inputmode'
      | 'autocapitalize'
      | 'autocomplete'
      | 'autocorrect'
      | 'spellcheck'
      | 'value'
      | 'defaultValue'
      | 'name'
      | 'required'
      | 'disabled'
      | 'pattern'
      | 'minlength'
      | 'maxlength'
    > {
  id?: string | undefined
  /**
   * The input's type. `'tel'` suits a phone mask; any other value renders `'text'`.
   * @default 'text'
   */
  type?: MaskedInputType | undefined
  /**
   * The virtual keyboard to show. Derived from the mask when not given: `'numeric'` when every
   * slot takes digits only, `'text'` otherwise.
   */
  inputMode?:
    | 'none'
    | 'text'
    | 'tel'
    | 'url'
    | 'email'
    | 'numeric'
    | 'decimal'
    | 'search'
    | undefined
  /**
   * The `autocapitalize` hint for virtual keyboards. Derived from the mask when not given:
   * `'characters'` when every letter slot upper-cases, `'off'` otherwise.
   */
  autoCapitalize?: string | undefined
  /** The `autocomplete` hint, such as `'tel-national'`. */
  autoComplete?: string | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: boolean | 'true' | 'false' | undefined
}

export interface MaskedInputGuideProps extends Omit<PartProps<MaskedInputGuideState>, 'children'> {
  /** Replaces the two spans; called with the state, which holds `typed` and `remaining`. */
  children?: Snippet<[MaskedInputGuideState]> | undefined
}
