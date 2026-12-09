'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableKeyedPart } from '../root/DataTableRoot'

/**
 * The title of the table: it names the table unless `aria-label` or `aria-labelledby` is passed
 * to the root. Place it as the first child of `DataTable.Root`.
 * Renders a `<caption>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableCaption(
  componentProps: DataTableCaption.Props & React.RefAttributes<HTMLTableCaptionElement>,
) {
  return useDataTableKeyedPart('caption', componentProps, 'caption')
}

export interface DataTableCaptionState {}

export interface DataTableCaptionProps extends BaseUIComponentProps<
  'caption',
  DataTableCaptionState
> {}

export namespace DataTableCaption {
  export type State = DataTableCaptionState
  export type Props = DataTableCaptionProps
}
