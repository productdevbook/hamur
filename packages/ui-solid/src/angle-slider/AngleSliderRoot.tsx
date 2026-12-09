import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { angleSliderPrimitive, angleSliderTags } from '@hamur/ui-dom/angle-slider'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type {
  AngleSliderRootChangeEventDetails,
  AngleSliderRootChangeEventReason,
  AngleSliderRootCommitEventDetails,
  AngleSliderRootCommitEventReason,
  AngleSliderRootState,
} from './context'

export const angleSliderParts = createParts(angleSliderPrimitive, angleSliderTags, formControl)

/**
 * Groups all parts of the angle slider: one value in degrees, 0 at the top and clockwise,
 * wrapping at a full turn.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Angle Slider](https://base-ui.com/react/components/angle-slider)
 */
export function AngleSliderRoot(props: AngleSliderRootProps): JSX.Element {
  return createComponent(angleSliderParts.Root, props as never)
}

export type { AngleSliderRootState }

export interface AngleSliderRootProps
  extends
    PartProps<AngleSliderRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'onChange'
    > {
  /**
   * The id of the angle slider root.
   */
  id?: string | undefined
  /**
   * Identifies the label of the angle slider for assistive technology.
   */
  'aria-labelledby'?: string | undefined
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
    | ((value: number, eventDetails: AngleSliderRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when a change is committed: on release, per key, per input change.
   * Does not fire if the value did not change, or if the change was canceled.
   * **Warning**: This is a generic event, not a change event.
   */
  onValueCommitted?:
    | ((value: number, eventDetails: AngleSliderRootCommitEventDetails) => void)
    | undefined
}

export namespace AngleSliderRoot {
  export type State = AngleSliderRootState
  export type Props = AngleSliderRootProps
  export type ChangeEventReason = AngleSliderRootChangeEventReason
  export type ChangeEventDetails = AngleSliderRootChangeEventDetails
  export type CommitEventReason = AngleSliderRootCommitEventReason
  export type CommitEventDetails = AngleSliderRootCommitEventDetails
}
