import type { Snippet } from 'svelte'
import type {
  Color,
  ColorChannel,
  ColorFormat,
  ColorGamut,
  ColorPickerChangeEventDetails,
  ColorPickerChangeReason,
  ColorPickerLabels,
  FieldRootState,
  WorkingColor,
  WorkingColorSpace,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { PopoverChangeEventDetails } from '../popover/context'
import type { PopoverRootActions } from '../popover/types'
import type { PopoverPopupProps, PopoverPopupState, PopoverTriggerState } from '../popover/types'
import type { NumberFieldInputProps, NumberFieldInputState } from '../number-field/types'

export type ColorPickerRootChangeEventReason = ColorPickerChangeReason
export type ColorPickerRootChangeEventDetails = ColorPickerChangeEventDetails
export type ColorPickerRootCommitEventReason = ColorPickerChangeReason
export interface ColorPickerRootCommitEventDetails {
  reason: ColorPickerRootCommitEventReason
  event: Event
  /** The working color. */
  color: WorkingColor | null
}
export type ColorPickerRootLabels = ColorPickerLabels

export interface ColorPickerRootState extends FieldRootState {
  /** Whether the user should be unable to change the color. */
  readOnly: boolean
  /** Whether the user must choose a color before submitting a form. */
  required: boolean
  /** Whether there is no color (the value is `null`). */
  empty: boolean
}

export interface ColorPickerRootBaseProps extends PartProps<ColorPickerRootState> {
  /** The color, any CSS color string, or `null` for no color. Use when controlled. */
  value?: string | null | undefined
  /**
   * The color when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Event handler called when the color changes, with the color in `format`. It runs only when
   * that string differs; `eventDetails.color` is the working color and `eventDetails.channel` the
   * channel that changed.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: ColorPickerRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when an interaction ends: a pointer release, a key press, an Input or
   * ChannelInput commit, a swatch press or an eyedropper pick.
   */
  onValueCommitted?:
    | ((value: string | null, eventDetails: ColorPickerRootCommitEventDetails) => void)
    | undefined
  /**
   * The format of the emitted and submitted string.
   * @default 'hex'
   */
  format?: ColorFormat | undefined
  /**
   * The space the Area, the sliders and the Wheel work in.
   * @default 'hsv'
   */
  colorSpace?: WorkingColorSpace | undefined
  /**
   * With `colorSpace="oklch"`, the gamut the controls map the color into.
   * @default 'srgb'
   */
  gamut?: ColorGamut | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the color. The inputs stay focusable and the
   * value is submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a color before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The texts, in English by default: the channel names, the value text templates, the color
   * name words, the Trigger, EyeDropper and Input names.
   */
  labels?: Partial<ColorPickerLabels> | undefined
  /** Names a color (in value texts, swatches and the Trigger) in place of the generated name. */
  getColorName?: ((color: Color) => string) | undefined
  /**
   * The locale of the numbers in value texts and channel inputs.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden input. */
  form?: string | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

export type ColorPickerRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'close-press'
  | 'focus-out'
  | 'imperative-action'
  | 'none'

export type ColorPickerRootOpenChangeEventDetails = PopoverChangeEventDetails & {
  reason: ColorPickerRootOpenChangeEventReason
}

export interface ColorPickerRootProps extends ColorPickerRootBaseProps {
  /** Whether the popup is open. Use when controlled. Used only with a `Trigger`. */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open. Use when uncontrolled.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the popup opens or closes. */
  onOpenChange?:
    | ((open: boolean, eventDetails: ColorPickerRootOpenChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the popup opens or closes. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** A ref to imperative actions: `unmount` and `close`. */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined
}

export interface ColorPickerTriggerState extends PopoverTriggerState {}

export interface ColorPickerTriggerProps extends PartProps<ColorPickerTriggerState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** The id of the trigger. */
  id?: string | undefined
}

export interface ColorPickerPopupState extends PopoverPopupState {}

export interface ColorPickerPopupProps extends PopoverPopupProps {}

export interface ColorPickerAreaState {
  /** Whether a pointer drags on the area. */
  dragging: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
  /** Whether the color picker is read-only. */
  readOnly: boolean
}

export interface ColorPickerAreaProps extends PartProps<ColorPickerAreaState> {
  /** The channel along the x axis. Saturation in `hsv` and `hsl`, chroma in `oklch` by default. */
  xChannel?: ColorChannel | undefined
  /** The channel along the y axis. Brightness in `hsv`, lightness in `hsl` and `oklch` by default. */
  yChannel?: ColorChannel | undefined
  /** The x channel's step for the arrow keys and the pointer. The channel's own by default. */
  xStep?: number | undefined
  /** The y channel's step for the arrow keys and the pointer. The channel's own by default. */
  yStep?: number | undefined
  /** The x channel's step with Shift. The channel's own by default. */
  xLargeStep?: number | undefined
  /** The y channel's step with Shift and Page Up or Page Down. The channel's own by default. */
  yLargeStep?: number | undefined
}

export interface ColorPickerAreaThumbState {
  /** Whether a pointer drags on the area. */
  dragging: boolean
  /** Whether one of the thumb's inputs has focus. */
  focused: boolean
  /** Whether the position lies outside the gamut. */
  outOfGamut: boolean
}

export interface ColorPickerAreaThumbProps extends PartProps<ColorPickerAreaThumbState> {
  /**
   * Replaces the value text of each input: `channel` is the input's channel, `color` the working
   * color.
   */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export interface ColorPickerChannelSliderState {
  /** The slider's orientation. */
  orientation: 'horizontal' | 'vertical'
  /** Whether a pointer drags on the slider. */
  dragging: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
}

export interface ColorPickerChannelSliderProps extends PartProps<ColorPickerChannelSliderState> {
  /** The channel the slider changes. */
  channel: ColorChannel
  /**
   * The slider's orientation. A vertical slider reads from the bottom.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  /** The step of the arrow keys and the pointer. The channel's own by default. */
  step?: number | undefined
  /** The step with Shift and Page Up or Page Down. The channel's own by default. */
  largeStep?: number | undefined
}

export interface ColorPickerChannelSliderThumbState {
  /** Whether a pointer drags on the slider. */
  dragging: boolean
  /** Whether the thumb's input has focus. */
  focused: boolean
}

export interface ColorPickerChannelSliderThumbProps extends PartProps<ColorPickerChannelSliderThumbState> {
  /** Replaces the value text: `channel` is the slider's channel, `color` the working color. */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export interface ColorPickerWheelState {
  /** Whether a pointer drags on the wheel. */
  dragging: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
}

export interface ColorPickerWheelProps extends PartProps<ColorPickerWheelState> {
  /** The hue step of the arrow keys and the pointer, in degrees. */
  step?: number | undefined
  /** The hue step with Shift and Page Up or Page Down, in degrees. */
  largeStep?: number | undefined
}

export interface ColorPickerWheelThumbState {
  /** Whether a pointer drags on the wheel. */
  dragging: boolean
  /** Whether the thumb's input has focus. */
  focused: boolean
}

export interface ColorPickerWheelThumbProps extends PartProps<ColorPickerWheelThumbState> {}

export interface ColorPickerInputState {
  /** Whether the text does not parse as a color. */
  invalid: boolean
  /** Whether the input has focus. */
  focused: boolean
}

export interface ColorPickerInputProps extends PartProps<ColorPickerInputState> {
  /** The format the input shows. The Root's by default. */
  format?: ColorFormat | undefined
}

export interface ColorPickerChannelInputState extends NumberFieldInputState {}

export interface ColorPickerChannelInputProps extends NumberFieldInputProps {
  /** The channel the input shows and changes. */
  channel: ColorChannel
  /** The step of the arrow keys. The channel's own by default. */
  step?: number | undefined
  /** The step with Shift and Page Up or Page Down. The channel's own by default. */
  largeStep?: number | undefined
  /** The step with Alt (or Meta). A tenth of the step by default. */
  smallStep?: number | undefined
  /**
   * The `Intl.NumberFormat` options of the number. Degrees for hue, percent for saturation,
   * brightness, lightness and alpha by default.
   */
  format?: Intl.NumberFormatOptions | undefined
}

export interface ColorPickerValueState {
  /** Whether there is no color. */
  empty: boolean
}

export interface ColorPickerValueProps extends Pick<
  PartProps<ColorPickerValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The format of the text. The Root's by default. */
  format?: ColorFormat | undefined
  /**
   * The content: a snippet of the value in the format (`null` for no color) and the working
   * color. By default, the value as text.
   */
  children?: Snippet<[value: string | null, color: WorkingColor]> | undefined
  [attribute: string]: unknown
}

export interface ColorPickerEyeDropperState {
  /** Whether the browser lacks the EyeDropper API (also before hydration). */
  unsupported: boolean
  /** Whether the eyedropper is open. */
  active: boolean
  /** Whether the color picker is disabled. */
  disabled: boolean
}

export interface ColorPickerEyeDropperProps extends PartProps<ColorPickerEyeDropperState> {
  /**
   * Whether the button stays focusable when disabled or unsupported.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

interface ColorPickerRangeInputProps extends PartProps {
  /** Replaces the value text: `channel` is the input's channel, `color` the working color. */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export interface ColorPickerAreaInputXProps extends ColorPickerRangeInputProps {}

export interface ColorPickerAreaInputYProps extends ColorPickerRangeInputProps {}

export interface ColorPickerChannelSliderInputProps extends ColorPickerRangeInputProps {}

export interface ColorPickerWheelInputProps extends ColorPickerRangeInputProps {}
