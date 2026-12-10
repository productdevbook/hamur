'use client'
import type * as React from 'react'
import { previewCardPrimitive, previewCardTags } from '@hamur/ui-dom/preview-card'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

/**
 * A presentational overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export const PreviewCardBackdrop = anchoredPopupParts(
  previewCardPrimitive,
  previewCardTags,
  'PreviewCard',
).Backdrop as unknown as React.ForwardRefExoticComponent<
  Omit<PreviewCardBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface PreviewCardBackdropState {
  /**
   * Whether the preview card is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface PreviewCardBackdropProps extends BaseUIComponentProps<
  'div',
  PreviewCardBackdropState
> {}

export namespace PreviewCardBackdrop {
  export type State = PreviewCardBackdropState
  export type Props = PreviewCardBackdropProps
}
