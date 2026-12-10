'use client'
import type * as React from 'react'
import { previewCardPrimitive, previewCardTags } from '@hamur/ui-dom/preview-card'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, Side, Align } from '../../internals/primitive-popup'

/**
 * Displays an element positioned against the preview card anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export const PreviewCardArrow = anchoredPopupParts(
  previewCardPrimitive,
  previewCardTags,
  'PreviewCard',
).Arrow as unknown as React.ForwardRefExoticComponent<
  Omit<PreviewCardArrow.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PreviewCardArrowState {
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
   * Whether the arrow cannot be centered on the anchor.
   */
  uncentered: boolean
}

export interface PreviewCardArrowProps extends BaseUIComponentProps<'div', PreviewCardArrowState> {}

export namespace PreviewCardArrow {
  export type State = PreviewCardArrowState
  export type Props = PreviewCardArrowProps
}
