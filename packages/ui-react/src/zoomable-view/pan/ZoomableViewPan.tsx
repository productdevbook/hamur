'use client'
import type * as React from 'react'
import type { ZoomableViewDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { zoomableViewParts } from '../root/ZoomableViewRoot'

/**
 * Moves the view over a zoomed content in one direction, for those who cannot drag.
 * Renders a `<button>` element.
 */
export const ZoomableViewPan = zoomableViewParts.Pan as unknown as React.ForwardRefExoticComponent<
  Omit<ZoomableViewPan.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface ZoomableViewPanState {
  /** The way the button moves the view. */
  direction: ZoomableViewDirection
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewPanProps extends BaseUIComponentProps<'button', ZoomableViewPanState> {
  /**
   * The way the view moves over the content.
   */
  direction: ZoomableViewDirection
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

export namespace ZoomableViewPan {
  export type State = ZoomableViewPanState
  export type Props = ZoomableViewPanProps
}
