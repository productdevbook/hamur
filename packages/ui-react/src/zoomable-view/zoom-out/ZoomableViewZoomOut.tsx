'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { zoomableViewParts } from '../root/ZoomableViewRoot'

/**
 * Zooms out by `zoomStep`.
 * Renders a `<button>` element.
 */
export const ZoomableViewZoomOut =
  zoomableViewParts.ZoomOut as unknown as React.ForwardRefExoticComponent<
    Omit<ZoomableViewZoomOut.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface ZoomableViewZoomOutState {
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewZoomOutProps extends BaseUIComponentProps<
  'button',
  ZoomableViewZoomOutState
> {
  /**
   * Whether the button should ignore user interaction. It stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace ZoomableViewZoomOut {
  export type State = ZoomableViewZoomOutState
  export type Props = ZoomableViewZoomOutProps
}
