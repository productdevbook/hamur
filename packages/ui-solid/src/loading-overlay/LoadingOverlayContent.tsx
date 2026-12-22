import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { LoadingOverlayState as CoreLoadingOverlayState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { loadingOverlayParts } from './LoadingOverlayRoot'

/**
 * The region that is blocked for every input while the overlay is shown.
 * Renders a `<div>` element.
 */
export function LoadingOverlayContent(props: LoadingOverlayContentProps): JSX.Element {
  return createComponent(loadingOverlayParts.Content, props as never)
}

export interface LoadingOverlayContentState extends CoreLoadingOverlayState {}

export interface LoadingOverlayContentProps
  extends
    PartProps<LoadingOverlayContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace LoadingOverlayContent {
  export type State = LoadingOverlayContentState
  export type Props = LoadingOverlayContentProps
}
