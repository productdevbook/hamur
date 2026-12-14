import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { imageComparePrimitive, imageCompareTags } from '@hamur/ui-dom/image-compare'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { createParts } from '../internals/primitive'
import type {
  ImageCompareRootChangeEventDetails,
  ImageCompareRootChangeEventReason,
  ImageCompareRootCommitEventDetails,
  ImageCompareRootCommitEventReason,
  ImageCompareRootState,
} from './context'

export const imageCompareParts = createParts(
  imageComparePrimitive,
  imageCompareTags,
  undefined,
  () => {
    const direction = useDirection()
    return () => ({ direction: direction() })
  },
)

/**
 * Groups all parts of the comparison: two layers stacked in one cell, and a divider the user moves
 * across them. A press or a drag anywhere on it moves the divider.
 * Renders a `<div>` element.
 */
export function ImageCompareRoot(props: ImageCompareRootProps): JSX.Element {
  return createComponent(imageCompareParts.Root, props as never)
}

export type { ImageCompareRootState }

export interface ImageCompareRootProps
  extends
    PartProps<ImageCompareRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'onChange'
    > {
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
    | ((value: number, eventDetails: ImageCompareRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when a change is committed: on release, per key, per input change, and
   * when the mouse leaves after `moveOnHover` moved the divider.
   * Does not fire if the value did not change, if the change was canceled, or when the browser
   * cancels a touch.
   * **Warning**: This is a generic event, not a change event.
   */
  onValueCommitted?:
    | ((value: number, eventDetails: ImageCompareRootCommitEventDetails) => void)
    | undefined
  /**
   * The axis the divider moves along. Horizontal puts the Before layer at the inline start
   * (the right in a right-to-left direction), vertical at the top.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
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

export namespace ImageCompareRoot {
  export type State = ImageCompareRootState
  export type Props = ImageCompareRootProps
  export type ChangeEventReason = ImageCompareRootChangeEventReason
  export type ChangeEventDetails = ImageCompareRootChangeEventDetails
  export type CommitEventReason = ImageCompareRootCommitEventReason
  export type CommitEventDetails = ImageCompareRootCommitEventDetails
}
