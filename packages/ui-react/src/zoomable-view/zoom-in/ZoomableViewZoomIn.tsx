'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { zoomableViewParts } from '../root/ZoomableViewRoot'

/**
 * Zooms in by `zoomStep`.
 * Renders a `<button>` element.
 */
export const ZoomableViewZoomIn =
  zoomableViewParts.ZoomIn as unknown as React.ForwardRefExoticComponent<
    Omit<ZoomableViewZoomIn.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface ZoomableViewZoomInState {
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewZoomInProps extends BaseUIComponentProps<
  'button',
  ZoomableViewZoomInState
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

export namespace ZoomableViewZoomIn {
  export type State = ZoomableViewZoomInState
  export type Props = ZoomableViewZoomInProps
}
