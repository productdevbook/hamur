'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { zoomableViewParts } from '../root/ZoomableViewRoot'

/**
 * Fits the content again.
 * Renders a `<button>` element.
 */
export const ZoomableViewReset =
  zoomableViewParts.Reset as unknown as React.ForwardRefExoticComponent<
    Omit<ZoomableViewReset.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface ZoomableViewResetState {
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewResetProps extends BaseUIComponentProps<
  'button',
  ZoomableViewResetState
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

export namespace ZoomableViewReset {
  export type State = ZoomableViewResetState
  export type Props = ZoomableViewResetProps
}
