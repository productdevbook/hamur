import { merge } from 'solid-js'
import { PopoverPositioner } from '../popover/PopoverPositioner'
import type { PopoverPositionerProps, PopoverPositionerState } from '../popover/PopoverPositioner'

/**
 * Positions the popup against the trigger; it moves as columns are added.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderPositioner(props: CascaderPositionerProps) {
  const part = merge(props, {
    get children() {
      return props.children
    },
    get align() {
      return props.align ?? 'start'
    },
  }) as PopoverPositionerProps
  return <PopoverPositioner {...part} />
}

export interface CascaderPositionerState extends PopoverPositionerState {}

export interface CascaderPositionerProps extends PopoverPositionerProps {}

export namespace CascaderPositioner {
  export type State = CascaderPositionerState
  export type Props = CascaderPositionerProps
}
