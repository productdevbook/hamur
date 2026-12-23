'use client'
import type * as React from 'react'
import type { LoadingOverlayState as CoreLoadingOverlayState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { loadingOverlayParts } from '../root/LoadingOverlayRoot'

/**
 * The region that is blocked for every input while the overlay is shown.
 * Renders a `<div>` element.
 */
export const LoadingOverlayContent =
  loadingOverlayParts.Content as unknown as React.ForwardRefExoticComponent<
    Omit<LoadingOverlayContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface LoadingOverlayContentState extends CoreLoadingOverlayState {}

export interface LoadingOverlayContentProps extends BaseUIComponentProps<
  'div',
  LoadingOverlayContentState
> {}

export namespace LoadingOverlayContent {
  export type State = LoadingOverlayContentState
  export type Props = LoadingOverlayContentProps
}
