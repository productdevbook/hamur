const fieldAttributes = {
  valid: 'data-valid',
  invalid: 'data-invalid',
  touched: 'data-touched',
  dirty: 'data-dirty',
  filled: 'data-filled',
  focused: 'data-focused',
} as const

const colorVariables = { color: '--color', colorOpaque: '--color-opaque' } as const

export const ColorPickerRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  empty: 'data-empty',
  ...fieldAttributes,
} as const
export const ColorPickerRootCssVariables = colorVariables
export const ColorPickerTriggerDataAttributes = {
  popupOpen: 'data-popup-open',
  disabled: 'data-disabled',
  empty: 'data-empty',
} as const
export const ColorPickerAreaDataAttributes = {
  dragging: 'data-dragging',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
} as const
export const ColorPickerAreaCssVariables = {
  areaBackground: '--area-background',
  hueColor: '--hue-color',
} as const
export const ColorPickerAreaThumbDataAttributes = {
  dragging: 'data-dragging',
  focused: 'data-focused',
  outOfGamut: 'data-out-of-gamut',
} as const
export const ColorPickerChannelSliderDataAttributes = {
  orientation: 'data-orientation',
  dragging: 'data-dragging',
  disabled: 'data-disabled',
} as const
export const ColorPickerChannelSliderCssVariables = {
  channelGradient: '--channel-gradient',
} as const
export const ColorPickerChannelSliderThumbDataAttributes = {
  dragging: 'data-dragging',
  focused: 'data-focused',
} as const
export const ColorPickerWheelDataAttributes = { dragging: 'data-dragging' } as const
export const ColorPickerWheelCssVariables = { wheelGradient: '--wheel-gradient' } as const
export const ColorPickerWheelThumbDataAttributes = {
  dragging: 'data-dragging',
  focused: 'data-focused',
} as const
export const ColorPickerWheelThumbCssVariables = { wheelAngle: '--wheel-angle' } as const
export const ColorPickerInputDataAttributes = {
  invalid: 'data-invalid',
  focused: 'data-focused',
} as const
export const ColorPickerValueDataAttributes = { empty: 'data-empty' } as const
export const ColorPickerEyeDropperDataAttributes = {
  unsupported: 'data-unsupported',
  active: 'data-active',
  disabled: 'data-disabled',
} as const
