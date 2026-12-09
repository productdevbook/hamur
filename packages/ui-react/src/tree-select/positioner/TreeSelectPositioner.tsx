'use client'
import * as React from 'react'
import { PopoverPositioner } from '../../popover/positioner/PopoverPositioner'
import type {
  PopoverPositionerProps,
  PopoverPositionerState,
} from '../../popover/positioner/PopoverPositioner'

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export const TreeSelectPositioner = React.forwardRef(function TreeSelectPositioner(
  componentProps: TreeSelectPositioner.Props,
  forwardedRef: React.ForwardedRef<HTMLDivElement>,
) {
  const { align = 'start', ...elementProps } = componentProps
  return <PopoverPositioner align={align} {...elementProps} ref={forwardedRef} />
})

export interface TreeSelectPositionerState extends PopoverPositionerState {}

export interface TreeSelectPositionerProps extends PopoverPositionerProps {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: PopoverPositionerProps['align']
}

export namespace TreeSelectPositioner {
  export type State = TreeSelectPositionerState
  export type Props = TreeSelectPositionerProps
}
