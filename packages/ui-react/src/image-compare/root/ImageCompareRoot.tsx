'use client'
import type * as React from 'react'
import { imageComparePrimitive, imageCompareTags } from '@hamur/ui-dom/image-compare'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { createParts } from '../../internals/primitive'
import type { REASONS } from '../../internals/reasons'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'

export const imageCompareParts = createParts(imageComparePrimitive, imageCompareTags)

const Root = imageCompareParts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups all parts of the comparison: two layers stacked in one cell, and a divider the user moves
 * across them. A press or a drag anywhere on it moves the divider.
 * Renders a `<div>` element.
 */
export const ImageCompareRoot = function ImageCompareRoot(props: ImageCompareRoot.Props) {
  return <Root {...(props as object)} direction={useDirection()} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ImageCompareRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ImageCompareRootState {
  /**
   * The share in percent of the Before layer that shows.
   */
  value: number
  /**
   * The axis the divider moves along.
   */
  orientation: Orientation
  /**
   * Whether the divider is being dragged.
   */
  dragging: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface ImageCompareRootProps extends BaseUIComponentProps<'div', ImageCompareRootState> {
  /**
   * The uncontrolled value when the comparison is initially rendered.
   *
   * To render a controlled comparison, use the `value` prop instead.
   * @default 50
   */
  defaultValue?: number | undefined
  /**
   * The share in percent of the Before layer that shows, from the start edge: 0 shows only
   * the After layer, 100 only the Before layer. Clamped to 0..100 and rounded to `step`.
   */
  value?: number | undefined
  /**
   * Callback fired when the value changes.
   *
   * The `eventDetails.reason` indicates what triggered the change:
   *
   * - `'input-change'` when the range input emits a change event (for example, from assistive technology)
   * - `'track-press'` when the comparison is pressed or tapped
   * - `'drag'` while dragging
   * - `'keyboard'` for keyboard input
   * - `'pointer'` when the divider follows the mouse (`moveOnHover`)
   * - `'none'` when the change is triggered without a specific interaction
   */
  onValueChange?:
    | ((value: number, eventDetails: ImageCompareRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when a change is committed: on release, per key, per input change, and
   * when the mouse leaves after `moveOnHover` moved the divider.
   * Does not fire if the value did not change, if the change was canceled, or when the browser
   * cancels a touch.
   * **Warning**: This is a generic event, not a change event.
   */
  onValueCommitted?:
    | ((value: number, eventDetails: ImageCompareRoot.CommitEventDetails) => void)
    | undefined
  /**
   * The axis the divider moves along. Horizontal puts the Before layer at the inline start
   * (the right in a right-to-left direction), vertical at the top.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * The granularity of the value, in percent.
   * @default 1
   */
  step?: number | undefined
  /**
   * The percent moved by Page Up/Page Down and Shift + an arrow key.
   * @default 10
   */
  largeStep?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the divider follows a mouse that moves over the comparison. Touch never hovers.
   * @default false
   */
  moveOnHover?: boolean | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting the value text.
   * Defaults to the user's runtime locale.
   * When server rendering, `en-US` is used until hydration.
   */
  locale?: Intl.LocalesArgument | undefined
}

export type ImageCompareRootChangeEventReason =
  | typeof REASONS.inputChange
  | typeof REASONS.trackPress
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.pointer
  | typeof REASONS.none
export type ImageCompareRootChangeEventDetails =
  BaseUIChangeEventDetails<ImageCompareRoot.ChangeEventReason>

export type ImageCompareRootCommitEventReason = ImageCompareRootChangeEventReason
export type ImageCompareRootCommitEventDetails =
  BaseUIGenericEventDetails<ImageCompareRoot.CommitEventReason>

export namespace ImageCompareRoot {
  export type State = ImageCompareRootState
  export type Props = ImageCompareRootProps
  export type ChangeEventReason = ImageCompareRootChangeEventReason
  export type ChangeEventDetails = ImageCompareRootChangeEventDetails
  export type CommitEventReason = ImageCompareRootCommitEventReason
  export type CommitEventDetails = ImageCompareRootCommitEventDetails
}
