'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListInstance } from '../root/GridListRoot'

/**
 * Content shown while the list has no rows. Renders nothing otherwise. It has no ARIA role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListEmpty(props: GridListEmpty.Props & React.RefAttributes<HTMLDivElement>) {
  return usePart(useGridListInstance(), 'empty', props as UsePartProps, 'div')
}

export interface GridListEmptyState {}

export interface GridListEmptyProps extends BaseUIComponentProps<'div', GridListEmptyState> {}

export namespace GridListEmpty {
  export type State = GridListEmptyState
  export type Props = GridListEmptyProps
}
