import { createComponent, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { sliderPrimitive, sliderTags } from '@hamur/ui-dom/slider'
import type { ActionDetails } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance, useSelect } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import { useDirection } from '../direction-provider'
import type {
  Orientation,
  SliderRootChangeEventDetails,
  SliderRootChangeEventReason,
  SliderRootCommitEventDetails,
  SliderRootState,
} from './context'

const flushSync = (update: () => void) => {
  update()
  flush()
}
const LTR = { flushSync, rtl: false }
const RTL = { flushSync, rtl: true }

export const sliderParts = createParts(sliderPrimitive, sliderTags, formControl, () => {
  const direction = useDirection()
  return () => ({ renderer: direction() === 'rtl' ? RTL : LTR })
})

/** The orientation of the slider a part is placed within (Media Player's SeekBuffered reads it). */
export const useSliderOrientation = () =>
  useSelect(useRootInstance(sliderPrimitive, 'Slider'), (_, options) => options.orientation)

/**
 * Groups all parts of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function SliderRoot<Value extends number | readonly number[] = number | readonly number[]>(
  props: SliderRootProps<Value>,
): JSX.Element {
  return createComponent(sliderParts.Root, props as never)
}

export type { SliderRootState }

export interface SliderRootProps<
  Value extends number | readonly number[] = number | readonly number[],
>
  extends
    PartProps<SliderRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'onChange'
    > {
  /**
   * The id of the slider root.
   */
  id?: string | undefined
  /**
   * Identifies the label of the slider for assistive technology.
   */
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
   * - `edge-client-only`: Same as `edge` but renders after hydration on the client, reducing bundle size in return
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

export namespace SliderRoot {
  export type State = SliderRootState
  export type Props<Value extends number | readonly number[] = number | readonly number[]> =
    SliderRootProps<Value>
  export type ChangeEventReason = SliderRootChangeEventReason
  export type ChangeEventDetails = SliderRootChangeEventDetails
  export type CommitEventDetails = SliderRootCommitEventDetails
}
