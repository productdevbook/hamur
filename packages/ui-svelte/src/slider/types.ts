import type { Snippet } from 'svelte'
import type { ActionDetails, ChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type Orientation = 'horizontal' | 'vertical'

export type SliderRootChangeEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'none'

export interface SliderRootChangeEventCustomProperties {
  activeThumbIndex: number
}

export type SliderRootChangeEventDetails = ChangeEventDetails<SliderRootChangeEventReason> &
  SliderRootChangeEventCustomProperties

export type SliderRootCommitEventReason =
  | 'input-change'
  | 'track-press'
  | 'drag'
  | 'keyboard'
  | 'none'

export interface SliderRootCommitEventDetails {
  reason: SliderRootCommitEventReason
  event: Event
}

export interface SliderRootState extends FieldRootState {
  activeThumbIndex: number
  disabled: boolean
  dragging: boolean
  max: number
  min: number
  minStepsBetweenValues: number
  orientation: Orientation
  step: number
  values: readonly number[]
  /** Whether a `valueCommittedAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueCommittedAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface ThumbMetadata {
  inputId: string | undefined
}

export interface SliderRootProps<
  Value extends number | readonly number[] = number | readonly number[],
> extends PartProps<SliderRootState> {
  /** The id of the slider root. */
  id?: string | undefined
  /** Identifies the label of the slider for assistive technology. */
  'aria-labelledby'?: string | undefined
  /**
   * The uncontrolled value of the slider when it's initially rendered.
   *
   * To render a controlled slider, use the `value` prop instead.
   */
  defaultValue?: Value | undefined
  /**
   * Whether the slider should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Options to format the input value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The maximum allowed value of the slider.
   * Should not be equal to min.
   * @default 100
   */
  max?: number | undefined
  /**
   * The minimum allowed value of the slider.
   * Should not be equal to max.
   * @default 0
   */
  min?: number | undefined
  /**
   * The minimum steps between values in a range slider.
   * @default 0
   */
  minStepsBetweenValues?: number | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the thumb inputs.
   * Useful when the slider is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The component orientation.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * The granularity with which the slider can step through values. (A "discrete" slider.)
   * The `min` prop serves as the origin for the valid values.
   * We recommend (max - min) to be evenly divisible by the step.
   * @default 1
   */
  step?: number | undefined
  /**
   * The granularity with which the slider can step through values when using Page Up/Page Down
   * or Shift + Arrow Up/Arrow Down.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * How the thumb(s) are aligned relative to `Slider.Control` when the value is at `min` or `max`:
   * - `center`: The center of the thumb is aligned with the control edge
   * - `edge`: The thumb is inset within the control such that its edge is aligned with the control edge
   * - `edge-client-only`: Same as `edge` but renders after React hydration on the client, reducing bundle size in return
   * @default 'center'
   */
  thumbAlignment?: 'center' | 'edge' | 'edge-client-only' | undefined
  /**
   * Controls how thumbs behave when they collide during pointer interactions.
   *
   * - `'push'` (default): Thumbs push each other without restoring their previous positions when dragged back.
   * - `'swap'`: Thumbs swap places when dragged past each other and restore their positions when dragged back.
   * - `'none'`: Thumbs cannot move past each other; excess movement is ignored.
   * @default 'push'
   */
  thumbCollisionBehavior?: 'push' | 'swap' | 'none' | undefined
  /**
   * The value of the slider.
   * For ranged sliders, provide an array with two values.
   */
  value?: Value | undefined
  /**
   * Callback function that is fired when the slider's value changed.
   * You can pull out the new value by accessing `event.target.value` (any).
   *
   * The `eventDetails.reason` indicates what triggered the change:
   *
   * - `'input-change'` when the hidden range input emits a change event (for example, via form integration)
   * - `'track-press'` when the control track is pressed
   * - `'drag'` while dragging a thumb
   * - `'keyboard'` for keyboard input
   * - `'none'` when the change is triggered without a specific interaction
   */
  onValueChange?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: SliderRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Callback function that is fired when the `pointerup` is triggered.
   *
   * **Warning**: This is a generic event not a change event.
   */
  onValueCommitted?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: SliderRootCommitEventDetails,
      ) => void)
    | undefined
  /**
   * An async function run after `onValueCommitted` with the committed value and its details, which
   * carry a `signal`. While its promise is pending, the parts of the slider have `data-pending`;
   * when it rejects, the slider shows the last confirmed value again.
   */
  valueCommittedAction?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: ActionDetails<SliderRootCommitEventDetails>,
      ) => unknown)
    | undefined
  /** Called with the reason when `valueCommittedAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, eventDetails: SliderRootCommitEventDetails) => void) | undefined
}

export interface SliderLabelState extends SliderRootState {}

export interface SliderLabelProps extends PartProps<SliderLabelState> {}

export interface SliderValueState extends SliderRootState {}

export interface SliderValueProps extends Pick<
  PartProps<SliderValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  [attribute: string]: unknown
  /**
   * A snippet that renders the value. It receives the formatted values and the raw values.
   * Without it, the formatted values are rendered, joined by an en dash.
   */
  children?:
    | Snippet<[formattedValues: readonly string[], values: readonly number[]]>
    | null
    | undefined
}

export interface SliderControlState extends SliderRootState {}

export interface SliderControlProps extends PartProps<SliderControlState> {}

export interface SliderTrackState extends SliderRootState {}

export interface SliderTrackProps extends PartProps<SliderTrackState> {}

export interface SliderIndicatorState extends SliderRootState {}

export interface SliderIndicatorProps extends PartProps<SliderIndicatorState> {}

export interface SliderThumbState extends SliderRootState {}

export interface SliderThumbProps extends Pick<
  PartProps<SliderThumbState>,
  'render' | 'class' | 'style' | 'ref' | 'children'
> {
  [attribute: string]: unknown
  /** The id of the thumb element. */
  id?: string | undefined
  'aria-describedby'?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the thumb should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A string value that provides a user-friendly name for the `aria-valuenow` attribute.
   */
  'aria-valuetext'?: string | undefined
  /**
   * A function which returns a string value that provides a user-friendly name for the input
   * associated with the thumb.
   */
  getAriaLabel?: ((index: number) => string) | null | undefined
  /**
   * A function which returns a string value that provides a user-friendly name for the
   * `aria-valuenow` attribute.
   */
  getAriaValueText?:
    | ((formattedValue: string, value: number, index: number) => string)
    | null
    | undefined
  /**
   * The index of the thumb which corresponds to the index of its value in the `value` or
   * `defaultValue` array. This prop is required to support server-side rendering for range
   * sliders with multiple thumbs.
   */
  index?: number | undefined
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
  /**
   * Optional tab index attribute forwarded to the thumb input. If not provided, the thumb input
   * uses the default `tabIndex`.
   */
  tabIndex?: number | undefined
}

export interface SliderInputProps extends PartProps<SliderRootState> {
  key?: unknown
  index?: number | undefined
  disabled?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-valuetext'?: string | undefined
  getAriaLabel?: ((index: number) => string) | null | undefined
  getAriaValueText?:
    | ((formattedValue: string, value: number, index: number) => string)
    | null
    | undefined
}
