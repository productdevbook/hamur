'use client'
import type * as React from 'react'
import type { LoadingOverlayOverlayState as CoreLoadingOverlayOverlayState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { loadingOverlayParts } from '../root/LoadingOverlayRoot'

/**
 * Covers the region, with the spinner, text or progress of your own, and buttons that keep
 * working. Rendered while the overlay is shown.
 * Renders a `<div>` element.
 */
export const LoadingOverlayOverlay =
  loadingOverlayParts.Overlay as unknown as React.ForwardRefExoticComponent<
    Omit<LoadingOverlayOverlay.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface LoadingOverlayOverlayState extends CoreLoadingOverlayOverlayState {}

export interface LoadingOverlayOverlayProps extends BaseUIComponentProps<
  'div',
  LoadingOverlayOverlayState
> {
  /**
   * Whether to keep the element in the DOM while the overlay is not shown.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace LoadingOverlayOverlay {
  export type State = LoadingOverlayOverlayState
  export type Props = LoadingOverlayOverlayProps
}
