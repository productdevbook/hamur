const fieldAttributes = {
  valid: 'data-valid',
  invalid: 'data-invalid',
  touched: 'data-touched',
  dirty: 'data-dirty',
  filled: 'data-filled',
  focused: 'data-focused',
} as const

export const RatingRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  previewing: 'data-previewing',
  pending: 'data-pending',
  ...fieldAttributes,
} as const
export const RatingItemDataAttributes = {
  checked: 'data-checked',
  unchecked: 'data-unchecked',
  fill: 'data-fill',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  ...fieldAttributes,
  previewing: 'data-previewing',
  pending: 'data-pending',
} as const
export const RatingItemCssVariables = { ratingItemFill: '--rating-item-fill' } as const
export const RatingClearDataAttributes = {
  disabled: 'data-disabled',
  pending: 'data-pending',
} as const
export const RatingValueDataAttributes = {
  previewing: 'data-previewing',
  pending: 'data-pending',
} as const
