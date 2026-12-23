'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { zoomableViewParts } from '../root/ZoomableViewRoot'

/**
 * What is zoomed: an image, a drawing or any box. Your CSS centres and fits it in the Viewport and
 * writes its `transform` from `--zoomable-view-zoom`, `--zoomable-view-pan-x` and
 * `--zoomable-view-pan-y`. Use `render` for an `<img>`.
 * Renders a `<div>` element.
 */
export const ZoomableViewContent =
  zoomableViewParts.Content as unknown as React.ForwardRefExoticComponent<
    Omit<ZoomableViewContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface ZoomableViewContentState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
  /** Whether the content is zoomed in. */
  zoomed: boolean
}

export interface ZoomableViewContentProps extends BaseUIComponentProps<
  'div',
  ZoomableViewContentState
> {}

export namespace ZoomableViewContent {
  export type State = ZoomableViewContentState
  export type Props = ZoomableViewContentProps
}
