'use client'
import type * as React from 'react'
import { previewCardPrimitive, previewCardTags } from '@hamur/ui-dom/preview-card'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/primitive-popup'

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export const PreviewCardPositioner = anchoredPopupParts(
  previewCardPrimitive,
  previewCardTags,
  'PreviewCard',
).Positioner as unknown as React.ForwardRefExoticComponent<
  Omit<PreviewCardPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PreviewCardPositionerState {
  /**
   * Whether the preview card is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether transitions should be skipped.
   */
  instant: 'dismiss' | 'focus' | undefined
}

export interface PreviewCardPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', PreviewCardPositionerState> {}

export namespace PreviewCardPositioner {
  export type State = PreviewCardPositionerState
  export type Props = PreviewCardPositionerProps
}
