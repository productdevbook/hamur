'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import * as ReactDOM from 'react-dom'
import { sliderPrimitive, sliderTags } from '@hamur/ui-dom/slider'
import type { SliderOptions } from '@hamur/ui-dom/slider'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import type { REASONS } from '../../internals/reasons'

export const sliderParts = createParts(sliderPrimitive, sliderTags, formControl)

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)
const Root = sliderParts.Root as unknown as React.FC<SliderRoot.Props & { renderer: object }>
const LTR = { flushSync: ReactDOM.flushSync, rtl: false }
const RTL = { flushSync: ReactDOM.flushSync, rtl: true }

/** The orientation of the slider a part is placed within (Media Player's SeekBuffered reads it). */
export const useSliderOrientation = () =>
  (useRootInstance(instanceContext(sliderPrimitive), 'Slider').options as SliderOptions).orientation

/**
 * Groups all parts of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export const SliderRoot = function SliderRoot(componentProps: SliderRoot.Props) {
  return <Root {...componentProps} renderer={useDirection() === 'rtl' ? RTL : LTR} />
} as {
  <Value extends number | readonly number[]>(
    props: SliderRoot.Props<Value> & {
      ref?: React.Ref<HTMLDivElement> | undefined
    },
  ): React.JSX.Element
}

export interface SliderRootState extends FieldRootState {
  /**
   * The index of the active thumb.
   */
  activeThumbIndex: number
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the thumb is currently being dragged.
   */
  dragging: boolean
  /**
   * The maximum value.
   */
  max: number
  /**
   * The minimum value.
   */
  min: number
  /**
   * The minimum steps between values in a range slider.
   * @default 0
   */
  minStepsBetweenValues: number
  /**
   * The component orientation.
   */
  orientation: Orientation
  /**
   * The step increment of the slider when incrementing or decrementing. It will snap
   * to multiples of this value. Decimal values are supported.
   * @default 1
   */
  step: number
  /**
   * The raw number value of the slider.
   */
  values: readonly number[]
  /**
   * Whether a `valueCommittedAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueCommittedAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface SliderRootProps<
  Value extends number | readonly number[] = number | readonly number[],
> extends BaseUIComponentProps<'div', SliderRootState> {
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
   * Options to format the value.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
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
   * Identifies the form that owns the slider inputs.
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
   * The granularity with which the slider can step through values when using Page Up/Page Down or Shift + Arrow Up/Arrow Down.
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
   * - `'swap'`: Thumbs swap places when dragged past each other.
   * - `'none'`: Thumbs cannot move past each other; excess movement is ignored.
   *
   * @default 'push'
   */
  thumbCollisionBehavior?: 'push' | 'swap' | 'none' | undefined
  /**
   * The value of the slider.
   * For range sliders, provide an array with one value per thumb.
   */
  value?: Value | undefined
  /**
   * Callback function that is fired when the slider's value changed.
   * Receives the new value as the first argument; the originating event is
   * available as `eventDetails.event`. The value is also reflected on
   * `eventDetails.event.target.value` for form integration.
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
        eventDetails: SliderRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Callback function that is fired when a value change is committed.
   * Does not fire if the value did not change, or if the change was canceled.
   * **Warning**: This is a generic event, not a change event.
   *
   * The `eventDetails.reason` indicates what triggered the commit:
   *
   * - `'drag'` while dragging a thumb
   * - `'track-press'` when the control track is pressed
   * - `'keyboard'` for keyboard input
   * - `'input-change'` when the hidden range input emits a change event (for example, via form integration)
   * - `'none'` when the commit occurs without a specific interaction
   */
  onValueCommitted?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: SliderRoot.CommitEventDetails,
      ) => void)
    | undefined
  /**
   * An async function run after `onValueCommitted` with the committed value and its details, which
   * carry a `signal`. While its promise is pending, the parts of the slider have `data-pending`;
   * when it rejects, the slider shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueCommittedAction?:
    | ((
        value: Value extends number ? number : Value,
        eventDetails: ActionDetails<SliderRoot.CommitEventDetails>,
      ) => unknown)
    | undefined
  /**
   * Called with the reason when `valueCommittedAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: SliderRoot.CommitEventDetails) => void)
    | undefined
}

export interface SliderRootChangeEventCustomProperties {
  /**
   * The index of the active thumb at the time of the change.
   */
  activeThumbIndex: number
}

export type SliderRootChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none
export type SliderRootChangeEventDetails = BaseUIChangeEventDetails<
  SliderRoot.ChangeEventReason,
  SliderRootChangeEventCustomProperties
>

export type SliderRootCommitEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none
export type SliderRootCommitEventDetails = BaseUIGenericEventDetails<SliderRoot.CommitEventReason>

export namespace SliderRoot {
  export type State = SliderRootState
  export type Props<Value extends number | readonly number[] = number | readonly number[]> =
    SliderRootProps<Value>
  export type ChangeEventReason = SliderRootChangeEventReason
  export type ChangeEventDetails = SliderRootChangeEventDetails
  export type CommitEventReason = SliderRootCommitEventReason
  export type CommitEventDetails = SliderRootCommitEventDetails
}
