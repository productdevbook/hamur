'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListInstance } from '../root/GridListRoot'
import { GridListGroupContext } from './GridListGroupContext'

/**
 * Groups related rows with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListGroup(props: GridListGroup.Props & React.RefAttributes<HTMLDivElement>) {
  const instance = useGridListInstance()
  const partKey = React.useId()
  return (
    <GridListGroupContext.Provider value={partKey}>
      {usePart(instance, 'group', { ...props, partKey }, 'div')}
    </GridListGroupContext.Provider>
  )
}

export interface GridListGroupState {
  /**
   * Whether the list is disabled.
   */
  disabled: boolean
}

export interface GridListGroupProps extends BaseUIComponentProps<'div', GridListGroupState> {}

export namespace GridListGroup {
  export type State = GridListGroupState
  export type Props = GridListGroupProps
}
