'use client'
import type * as React from 'react'
import { angleSliderPrimitive, angleSliderTags } from '@hamur/ui-dom/angle-slider'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { createParts } from '../../internals/primitive'
import { formControl } from '../../internals/primitive-form'
import type { REASONS } from '../../internals/reasons'

export const angleSliderParts = createParts(angleSliderPrimitive, angleSliderTags, formControl)

/**
 * Groups all parts of the angle slider: one value in degrees, 0 at the top and clockwise,
 * wrapping at a full turn.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export const AngleSliderRoot = angleSliderParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<AngleSliderRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface AngleSliderRootState extends FieldRootState {
  /**
   * The value in degrees.
   */
  value: number
  /**
   * Whether the thumb is being dragged.
   */
  dragging: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface AngleSliderRootProps extends BaseUIComponentProps<'div', AngleSliderRootState> {
  /**
   * The uncontrolled value in degrees when the slider is initially rendered,
   * normalised into one turn and to the nearest position.
   *
   * To render a controlled angle slider, use the `value` prop instead.
   * @default 0
   */
  defaultValue?: number | undefined
  /**
   * The value in degrees, 0 at the top and clockwise.
   * Normalised into one turn (`-90` is `270`, `450` is `90`) and to the nearest position.
   */
  value?: number | undefined
  /**
   * Whether the slider should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Options to format the value, merged over `{ style: 'unit', unit: 'degree', unitDisplay: 'narrow' }`.
   */
  format?: Intl.NumberFormatOptions | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the slider input.
   * Useful when the slider is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The degrees between positions: `0, step, 2·step, …` below 360.
   * We recommend a step that divides 360.
   * @default 1
   */
  step?: number | undefined
  /**
   * The degrees moved by Page Up/Page Down and Shift + an arrow key, and the multiple a pointer snaps to while Shift is held.
   * @default 15
   */
  largeStep?: number | undefined
  /**
   * Callback fired when the value changes.
   *
   * The `eventDetails.reason` indicates what triggered the change:
   *
   * - `'input-change'` when the range input emits a change event (for example, from assistive technology)
   * - `'track-press'` when the control is pressed
   * - `'drag'` while dragging
   * - `'keyboard'` for keyboard input
   * - `'none'` when the change is triggered without a specific interaction
   */
  onValueChange?:
    | ((value: number, eventDetails: AngleSliderRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when a change is committed: on release, per key, per input change.
   * Does not fire if the value did not change, or if the change was canceled.
   * **Warning**: This is a generic event, not a change event.
   */
  onValueCommitted?:
    | ((value: number, eventDetails: AngleSliderRoot.CommitEventDetails) => void)
    | undefined
}

export type AngleSliderRootChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.none
export type AngleSliderRootChangeEventDetails =
  BaseUIChangeEventDetails<AngleSliderRoot.ChangeEventReason>

export type AngleSliderRootCommitEventReason = AngleSliderRootChangeEventReason
export type AngleSliderRootCommitEventDetails =
  BaseUIGenericEventDetails<AngleSliderRoot.CommitEventReason>

export namespace AngleSliderRoot {
  export type State = AngleSliderRootState
  export type Props = AngleSliderRootProps
  export type ChangeEventReason = AngleSliderRootChangeEventReason
  export type ChangeEventDetails = AngleSliderRootChangeEventDetails
  export type CommitEventReason = AngleSliderRootCommitEventReason
  export type CommitEventDetails = AngleSliderRootCommitEventDetails
}
