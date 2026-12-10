'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, TransitionStatus } from '../../internals/primitive-popup'

/**
 * A positioning container for the spotlight popup that can be made scrollable.
 * Renders a `<div>` element.
 */
export const SpotlightViewport = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Viewport as unknown as React.ForwardRefExoticComponent<
  Omit<SpotlightViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SpotlightViewportState {
  /**
   * Whether the spotlight is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether the spotlight is nested within another dialog.
   */
  nested: boolean
  /**
   * Whether the spotlight has nested dialogs open.
   */
  nestedDialogOpen: boolean
}

export interface SpotlightViewportProps extends BaseUIComponentProps<
  'div',
  SpotlightViewportState
> {}

export namespace SpotlightViewport {
  export type State = SpotlightViewportState
  export type Props = SpotlightViewportProps
}
