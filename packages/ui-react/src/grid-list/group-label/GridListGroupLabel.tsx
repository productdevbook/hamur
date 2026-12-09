'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListInstance } from '../root/GridListRoot'
import { useGridListGroupContext } from '../group/GridListGroupContext'

/**
 * A label that names its group. Hidden from assistive technology, which reads it as the
 * group's name.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListGroupLabel(
  props: GridListGroupLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useGridListInstance()
  const group = useGridListGroupContext()
  return usePart(instance, 'groupLabel', { ...props, partKey: React.useId(), group }, 'div')
}

export interface GridListGroupLabelState {}

export interface GridListGroupLabelProps extends BaseUIComponentProps<
  'div',
  GridListGroupLabelState
> {}

export namespace GridListGroupLabel {
  export type State = GridListGroupLabelState
  export type Props = GridListGroupLabelProps
}
