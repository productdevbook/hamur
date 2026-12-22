import type { Snippet } from 'svelte'
import type { HTMLInputAttributes } from 'svelte/elements'
import type {
  FieldRootState,
  PhoneInputChangeEventDetails,
  PhoneInputChangeEventReason,
  PhoneInputCountryChangeEventDetails,
  PhoneInputCountryChangeEventReason,
  PhoneInputCountryNameGetter,
  PhoneInputFormat,
  PhoneInputInvalidEventDetails,
  PhoneInputInvalidEventReason,
  PhoneInputMetadata,
} from '@hamur/ui-core'
import type { PhoneInputMetadataLoader } from '@hamur/ui-dom/phone-input'
import type { PartProps } from '../internals/primitive.svelte'

export type PhoneInputRootChangeEventReason = PhoneInputChangeEventReason
export type PhoneInputRootChangeEventDetails = PhoneInputChangeEventDetails
export type PhoneInputRootCountryChangeEventReason = PhoneInputCountryChangeEventReason
export type PhoneInputRootCountryChangeEventDetails = PhoneInputCountryChangeEventDetails
export type PhoneInputRootInvalidEventReason = PhoneInputInvalidEventReason
export type PhoneInputRootInvalidEventDetails = PhoneInputInvalidEventDetails

export interface PhoneInputRootState extends FieldRootState {
  /** The number in E.164 (`+905321234567`), or `''`. */
  value: string
  /** The region of the number, or `null`. */
  country: string | null
  /** The text the Input shows. */
  formattedValue: string
  /** Whether the number has a possible length for its region. */
  possible: boolean
  /** Whether there is no number. */
  empty: boolean
  readOnly: boolean
  required: boolean
}

// oxlint-disable-next-line no-unused-vars -- Generated popup roots supply a payload type even when the input has no payload.
export interface PhoneInputRootProps<_ = any> extends PartProps<PhoneInputRootState> {
  /** The number in E.164 (`+905321234567`), or `''`. Use when controlled. */
  value?: string | undefined
  /** The initial number. Use `value` for a controlled phone input. */
  defaultValue?: string | undefined
  /** Callback fired when the number changes. */
  onValueChange?:
    | ((value: string, eventDetails: PhoneInputRootChangeEventDetails) => void)
    | undefined
  /** Callback fired when typed, pasted or dropped text is rejected. */
  onValueInvalid?:
    | ((value: string, eventDetails: PhoneInputRootInvalidEventDetails) => void)
    | undefined
  /** The region of the number (`'TR'`), or `null`. Use when controlled. */
  country?: string | null | undefined
  /** The region when the component is initially rendered. */
  defaultCountry?: string | null | undefined
  /** Callback fired when the region changes: a pick, a typed or pasted calling code, or a value. */
  onCountryChange?:
    | ((country: string | null, eventDetails: PhoneInputRootCountryChangeEventDetails) => void)
    | undefined
  /** The numbering data: regions by code, from `@hamur/phone-data` or a merge of its modules. */
  metadata: PhoneInputMetadata
  /** Returns the group of a calling code `metadata` lacks, or a promise of it. */
  loadMetadata?: PhoneInputMetadataLoader | undefined
  /** The regions offered, in order. Defaults to every region of `metadata`, sorted by name. */
  countries?: readonly string[] | undefined
  /**
   * How the Input shows a number typed without `+`: grouped without the trunk prefix, or in the
   * region's national format.
   */
  format?: PhoneInputFormat | undefined
  /** The locale of the country names and the search. */
  locale?: Intl.LocalesArgument | undefined
  /** A region's name in `locale`. Defaults to `Intl.DisplayNames`. */
  getCountryName?: PhoneInputCountryNameGetter | undefined
  /** Normalizes every incoming text before it is read. */
  normalizeValue?: ((text: string) => string) | undefined
  /** Identifies the number when a form is submitted. */
  name?: string | undefined
  /** Identifies the region when a form is submitted, in a second hidden input. */
  countryName?: string | undefined
  /** The `id` of the `form` element the hidden inputs belong to. */
  form?: string | undefined
  /** Whether the user must enter a number before submitting a form. */
  required?: boolean | undefined
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
  /** Whether the user should be unable to change the number or the country. */
  readOnly?: boolean | undefined
  /** A ref to the hidden input that holds the number. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface PhoneInputTriggerState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  country: string | null
}
export interface PhoneInputTriggerProps extends PartProps<PhoneInputTriggerState> {
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
  [attribute: string]: any
}

export type PhoneInputInputState = PhoneInputRootState
export interface PhoneInputInputProps
  extends
    PartProps<PhoneInputInputState>,
    Omit<
      HTMLInputAttributes,
      | keyof PartProps
      | 'type'
      | 'value'
      | 'defaultValue'
      | 'name'
      | 'required'
      | 'disabled'
      | 'pattern'
      | 'autocomplete'
    > {
  /** The `autocomplete` hint: `tel` lets the browser fill the whole number. */
  autoComplete?: string | undefined
}

export interface PhoneInputValueState {
  country: string | null
  name: string | null
}
export interface PhoneInputValueProps extends Omit<PartProps<PhoneInputValueState>, 'children'> {
  /** The text, given the country. Defaults to the country's name. */
  children?: Snippet<[string | null]> | undefined
  /** The text shown with no country. */
  placeholder?: string | undefined
}

export interface PhoneInputFlagState {
  region: string | null
  flag: string
}
export interface PhoneInputFlagProps extends Omit<PartProps<PhoneInputFlagState>, 'children'> {
  children?: Snippet<[PhoneInputFlagState]> | undefined
}

export interface PhoneInputCallingCodeState {
  region: string | null
  callingCode: string | null
  /** Whether the Input's text has its own `+` and calling code. */
  hidden: boolean
}
export interface PhoneInputCallingCodeProps extends Omit<
  PartProps<PhoneInputCallingCodeState>,
  'children'
> {
  children?: Snippet<[PhoneInputCallingCodeState]> | undefined
}
