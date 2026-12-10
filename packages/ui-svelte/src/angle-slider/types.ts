import type { Snippet } from 'svelte'
import type { ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface AngleSliderRootState extends FieldRootState {
  /** The value, in degrees. */
  value: number
  /** Whether a pointer drags the thumb. */
  dragging: boolean
  /** Whether the slider ignores user interaction. */
  disabled: boolean
}

export type AngleSliderRootChangeEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'none'

export type AngleSliderRootChangeEventDetails = ChangeEventDetails<AngleSliderRootChangeEventReason>

export type AngleSliderRootCommitEventReason = AngleSliderRootChangeEventReason

export interface AngleSliderRootCommitEventDetails {
  reason: AngleSliderRootCommitEventReason
  event: Event
}

export interface AngleSliderRootProps extends PartProps<AngleSliderRootState> {
  /** The id of the root. */
  id?: string | undefined
  /** Identifies the label of the slider for assistive technology. */
  'aria-labelledby'?: string | undefined
  /**
   * The uncontrolled value in degrees when it's initially rendered.
   * @default 0
   */
  defaultValue?: number | undefined
  /** The value in degrees, from 0 up to but not including 360. */
  value?: number | undefined
  /**
   * Whether the slider should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Options to format the value. */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the input. */
  form?: string | undefined
  /**
   * The granularity of the value, in degrees.
   * @default 1
   */
  step?: number | undefined
  /**
   * The step with Page Up, Page Down, Shift and an arrow key, or Shift and a drag, in degrees.
   * @default 15
   */
  largeStep?: number | undefined
  /** Callback fired when the value changes. */
  onValueChange?:
    | ((value: number, eventDetails: AngleSliderRootChangeEventDetails) => void)
    | undefined
  /** Callback fired when an interaction ends with a new value. */
  onValueCommitted?:
    | ((value: number, eventDetails: AngleSliderRootCommitEventDetails) => void)
    | undefined
}

export type AngleSliderLabelState = AngleSliderRootState

export interface AngleSliderLabelProps extends PartProps<AngleSliderLabelState> {}

export interface AngleSliderControlState extends AngleSliderRootState {}

export interface AngleSliderControlProps extends PartProps<AngleSliderControlState> {}

export interface AngleSliderIndicatorState extends AngleSliderRootState {}

export interface AngleSliderIndicatorProps extends PartProps<AngleSliderIndicatorState> {}

export interface AngleSliderMarkerState extends AngleSliderRootState {
  /** Whether the marker is at the value. */
  active: boolean
  /** Whether the marker lies on the arc from 0 to the value. */
  filled: boolean
}

export interface AngleSliderMarkerProps extends PartProps<AngleSliderMarkerState> {
  /** The marker's angle, in degrees. */
  value: number
}

export interface AngleSliderThumbState extends AngleSliderRootState {}

export interface AngleSliderThumbProps extends Pick<
  PartProps<AngleSliderThumbState>,
  'render' | 'class' | 'style' | 'ref' | 'children'
> {
  [attribute: string]: unknown
  'aria-describedby'?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /** A user-friendly name for the `aria-valuenow` attribute. */
  'aria-valuetext'?: string | undefined
  /** A function which returns a user-friendly name for the `aria-valuenow` attribute. */
  getAriaValueText?: ((formattedValue: string, value: number) => string) | null | undefined
  /** A ref to access the nested input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /** A blur handler of the nested input element. */
  onblur?: ((event: FocusEvent) => void) | undefined
  /** A focus handler of the nested input element. */
  onfocus?: ((event: FocusEvent) => void) | undefined
  /** A key down handler of the nested input element. */
  onkeydown?: ((event: KeyboardEvent) => void) | undefined
  /** The tab index of the nested input element. */
  tabIndex?: number | undefined
}

export interface AngleSliderInputProps extends PartProps<AngleSliderRootState> {}

export interface AngleSliderValueState extends AngleSliderRootState {}

export interface AngleSliderValueProps extends Pick<
  PartProps<AngleSliderValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * A snippet that renders the value. It receives the formatted value and the raw value.
   * Without it, the formatted value is rendered.
   */
  children?: Snippet<[formattedValue: string, value: number]> | null | undefined
}
