import { merge } from 'solid-js'
import { PopoverPositioner } from '../popover/PopoverPositioner'
import type { PopoverPositionerProps, PopoverPositionerState } from '../popover/PopoverPositioner'

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectPositioner(props: TreeSelectPositionerProps) {
  const part = merge(props, {
    get align() {
      return props.align ?? 'start'
    },
  }) as PopoverPositionerProps
  return <PopoverPositioner {...part} />
}

export interface TreeSelectPositionerState extends PopoverPositionerState {}

export interface TreeSelectPositionerProps extends PopoverPositionerProps {}

export namespace TreeSelectPositioner {
  export type State = TreeSelectPositionerState
  export type Props = TreeSelectPositionerProps
}
