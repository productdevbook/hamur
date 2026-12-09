'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 */
export const SpotlightBackdrop = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Backdrop as unknown as React.ForwardRefExoticComponent<
  Omit<SpotlightBackdrop.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SpotlightBackdropProps extends BaseUIComponentProps<
  'div',
  SpotlightBackdropState
> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
}

export interface SpotlightBackdropState {
  /**
   * Whether the spotlight is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export namespace SpotlightBackdrop {
  export type Props = SpotlightBackdropProps
  export type State = SpotlightBackdropState
}
