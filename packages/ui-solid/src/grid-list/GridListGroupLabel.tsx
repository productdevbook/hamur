import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useGridListGroup, useGridListInstance } from './context'

/**
 * A label that names its group. Hidden from assistive technology, which reads it as the
 * group's name.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListGroupLabel(props: GridListGroupLabelProps): JSX.Element {
  const instance = useGridListInstance()
  const group = useGridListGroup()
  return usePart(
    instance,
    'groupLabel',
    merge(props, { key: createUniqueId(), group: group.key }) as UsePartProps,
    'div',
  )
}

export interface GridListGroupLabelState {}

export interface GridListGroupLabelProps
  extends
    PartProps<GridListGroupLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace GridListGroupLabel {
  export type State = GridListGroupLabelState
  export type Props = GridListGroupLabelProps
}
