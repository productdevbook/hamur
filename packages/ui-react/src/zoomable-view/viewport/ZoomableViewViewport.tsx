'use client'
import type * as React from 'react'
import type { ZoomableViewRootState } from '../root/ZoomableViewRoot'
import type { BaseUIComponentProps } from '../../internals/types'
import { zoomableViewParts } from '../root/ZoomableViewRoot'

/**
 * The box the content is seen through: it takes the gestures and, with focus, the keys. Give it a
 * size and clip its overflow. Name it with `labels.viewport` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const ZoomableViewViewport =
  zoomableViewParts.Viewport as unknown as React.ForwardRefExoticComponent<
    Omit<ZoomableViewViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ZoomableViewViewportState extends ZoomableViewRootState {}

export interface ZoomableViewViewportProps extends BaseUIComponentProps<
  'div',
  ZoomableViewViewportState
> {}

export namespace ZoomableViewViewport {
  export type State = ZoomableViewViewportState
  export type Props = ZoomableViewViewportProps
}
