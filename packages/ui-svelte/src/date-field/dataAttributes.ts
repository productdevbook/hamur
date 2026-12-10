/** The `data-*` attributes of the Root of DateField, TimeField and DateTimeField. */
export const DateFieldRootDataAttributes = {
  /** Present when the field is disabled. */
  disabled: 'data-disabled',
  /** Present when the field does not allow changing the value. */
  readOnly: 'data-readonly',
  /** Present when the field is required. */
  required: 'data-required',
  /** Present when no segment has a value. */
  empty: 'data-empty',
  /** Present when every segment has a value. */
  filled: 'data-filled',
  /** Present when some segments have a value and others do not. */
  incomplete: 'data-incomplete',
  /** Present when focus is inside the field. */
  focused: 'data-focused',
  /** Present when the field is invalid. */
  invalid: 'data-invalid',
} as const
