import type {
  ChangeEventDetails,
  Color,
  ColorNameLabels,
  ColorSwatchPickerChangeReason,
  FieldRootState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type ColorSwatchPickerRootChangeEventReason = ColorSwatchPickerChangeReason
export type ColorSwatchPickerRootChangeEventDetails =
  ChangeEventDetails<ColorSwatchPickerRootChangeEventReason>

export interface ColorSwatchPickerRootState extends FieldRootState {
  /** Whether the swatch picker is disabled. */
  disabled: boolean
  /** Whether the user should be unable to change the color. */
  readOnly: boolean
  /** Whether the user must choose a color before submitting a form. */
  required: boolean
}

export interface ColorSwatchPickerRootProps extends PartProps<ColorSwatchPickerRootState> {
  /**
   * The checked color, or `null` for none. Use when controlled. Inside `ColorPicker.Root` the
   * picker's color.
   */
  value?: string | null | undefined
  /**
   * The checked color when the component is initially rendered. Use when uncontrolled.
   * @default null
   */
  defaultValue?: string | null | undefined
  /** Event handler called when an item is checked, with the item's `value`. */
  onValueChange?:
    | ((value: string | null, eventDetails: ColorSwatchPickerRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the color. The items stay focusable.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a color before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the arrow keys wrap from the last item to the first and back.
   * @default true
   */
  loopFocus?: boolean | undefined
  /** The color name words of the items' names, in English by default. */
  labels?: Partial<ColorNameLabels> | undefined
  /** Names an item's color in place of the generated name. */
  getColorName?: ((color: Color) => string) | undefined
  /** The locale of the transparency percentage in the names. */
  locale?: Intl.LocalesArgument | undefined
  /** Identifies the field when a form is submitted. Not used inside `ColorPicker.Root`. */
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

export interface ColorSwatchPickerItemState {
  /** Whether the item's color is the value. */
  checked: boolean
  /** Whether the item or the swatch picker is disabled. */
  disabled: boolean
}

export interface ColorSwatchPickerItemProps extends PartProps<ColorSwatchPickerItemState> {
  /** The item's color, any CSS color string. */
  value: string
  /**
   * Whether the item cannot be checked. Arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `true` when `render` is one.
   * @default false
   */
  nativeButton?: boolean | undefined
}
