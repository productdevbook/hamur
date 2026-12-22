import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { LoadingOverlayOverlayState as CoreLoadingOverlayOverlayState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { loadingOverlayParts } from './LoadingOverlayRoot'

/**
 * Covers the region, with the spinner, text or progress of your own, and buttons that keep
 * working. Rendered while the overlay is shown.
 * Renders a `<div>` element.
 */
export function LoadingOverlayOverlay(props: LoadingOverlayOverlayProps): JSX.Element {
  return createComponent(loadingOverlayParts.Overlay, props as never)
}

export interface LoadingOverlayOverlayState extends CoreLoadingOverlayOverlayState {}

export interface LoadingOverlayOverlayProps
  extends
    PartProps<LoadingOverlayOverlayState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
