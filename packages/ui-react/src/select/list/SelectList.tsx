'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { selectParts } from '../root/SelectRoot'

/**
 * A container for the select items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectList = selectParts.List as unknown as React.ForwardRefExoticComponent<
  Omit<SelectList.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SelectListProps extends BaseUIComponentProps<'div', SelectListState> {}

export interface SelectListState {}

export namespace SelectList {
  export type Props = SelectListProps
  export type State = SelectListState
}
