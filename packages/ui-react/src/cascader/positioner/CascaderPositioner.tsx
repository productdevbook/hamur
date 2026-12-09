'use client'
import * as React from 'react'
import { PopoverPositioner } from '../../popover/positioner/PopoverPositioner'
import type {
  PopoverPositionerProps,
  PopoverPositionerState,
} from '../../popover/positioner/PopoverPositioner'

/**
 * Positions the popup against the trigger; it moves as columns are added.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderPositioner = React.forwardRef(function CascaderPositioner(
  componentProps: CascaderPositioner.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const { align = 'start', ...elementProps } = componentProps
  return <PopoverPositioner align={align} {...elementProps} ref={forwardedRef} />
})

export interface CascaderPositionerState extends PopoverPositionerState {}

export interface CascaderPositionerProps extends PopoverPositionerProps {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: PopoverPositionerProps['align']
}

export namespace CascaderPositioner {
  export type State = CascaderPositionerState
  export type Props = CascaderPositionerProps
}
