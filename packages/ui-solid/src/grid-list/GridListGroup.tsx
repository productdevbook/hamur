import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { GridListGroupContextProvider, useGridListInstance } from './context'

/**
 * Groups related rows with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListGroup(props: GridListGroupProps): JSX.Element {
  const instance = useGridListInstance()
  const key = createUniqueId()
  return createComponent(GridListGroupContextProvider, {
    value: { key },
    get children() {
      return usePart(instance, 'group', merge(props, { key }) as UsePartProps, 'div')
    },
  })
}

export interface GridListGroupState {
  /**
   * Whether the list is disabled.
   */
  disabled: boolean
}

export interface GridListGroupProps
  extends
    PartProps<GridListGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace GridListGroup {
  export type State = GridListGroupState
  export type Props = GridListGroupProps
}
