export const EditableRootDataAttributes = {
  editing: 'data-editing',
  empty: 'data-empty',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  autoresize: 'data-autoresize',
  valid: 'data-valid',
  invalid: 'data-invalid',
  dirty: 'data-dirty',
  touched: 'data-touched',
  filled: 'data-filled',
  focused: 'data-focused',
  pending: 'data-pending',
} as const

export const EditablePreviewDataAttributes = EditableRootDataAttributes

export const EditableInputDataAttributes = {
  ...EditableRootDataAttributes,
  rejected: 'data-rejected',
} as const

export const EditableEditTriggerDataAttributes = {
  disabled: 'data-disabled',
  pending: 'data-pending',
} as const

export const EditableSubmitTriggerDataAttributes = EditableEditTriggerDataAttributes

export const EditableCancelTriggerDataAttributes = EditableEditTriggerDataAttributes
