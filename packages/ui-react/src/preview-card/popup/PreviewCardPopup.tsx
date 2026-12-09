'use client'
import type * as React from 'react'
import { previewCardPrimitive, previewCardTags } from '@hamur/ui-dom/preview-card'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type {
  BaseUIComponentProps,
  Side,
  Align,
  TransitionStatus,
} from '../../internals/primitive-popup'

/**
 * A container for the preview card contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export const PreviewCardPopup = anchoredPopupParts(
  previewCardPrimitive,
  previewCardTags,
  'PreviewCard',
).Popup as unknown as React.ForwardRefExoticComponent<
  Omit<PreviewCardPopup.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PreviewCardPopupState {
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
   * Whether transitions should be skipped.
   */
  instant: 'dismiss' | 'focus' | undefined
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface PreviewCardPopupProps extends BaseUIComponentProps<'div', PreviewCardPopupState> {}

export namespace PreviewCardPopup {
  export type State = PreviewCardPopupState
  export type Props = PreviewCardPopupProps
}
