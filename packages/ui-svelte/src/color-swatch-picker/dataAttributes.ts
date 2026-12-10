const fieldAttributes = {
  valid: 'data-valid',
  invalid: 'data-invalid',
  touched: 'data-touched',
  dirty: 'data-dirty',
  filled: 'data-filled',
  focused: 'data-focused',
} as const

export const ColorSwatchPickerRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  ...fieldAttributes,
} as const
export const ColorSwatchPickerItemDataAttributes = {
  checked: 'data-checked',
  unchecked: 'data-unchecked',
  disabled: 'data-disabled',
} as const
export const ColorSwatchPickerItemCssVariables = { color: '--color' } as const
