import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useDataTableKeyedPart } from './context'

/**
 * The title of the table: it names the table unless `aria-label` or `aria-labelledby` is passed
 * to the root. Place it as the first child of `DataTable.Root`.
 * Renders a `<caption>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableCaption(props: DataTableCaptionProps): JSX.Element {
  return useDataTableKeyedPart('caption', props, 'caption')
}

export interface DataTableCaptionState {}

export interface DataTableCaptionProps
  extends
    PartProps<DataTableCaptionState>,
    Omit<
      JSX.HTMLAttributes<HTMLTableCaptionElement>,
      'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  id?: string | undefined
}

export namespace DataTableCaption {
  export type State = DataTableCaptionState
  export type Props = DataTableCaptionProps
}
