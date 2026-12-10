import { createComponent, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { DataTableCheckboxContextProvider, useDataTableKeyedPart } from './context'
import type { DataTableCheckboxState } from './DataTableRowCheckbox'

/**
 * The checkbox that selects every row, or clears them when all are selected; mixed while some
 * are. Disabled rows keep their state. Needs a `multiple` table.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableSelectAllCheckbox(props: DataTableSelectAllCheckboxProps): JSX.Element {
  const checkbox = createMemo(() => ({
    kind: 'all' as const,
    disabled: props.disabled ?? false,
  }))
  return createComponent(DataTableCheckboxContextProvider, {
    value: checkbox,
    get children() {
      return useDataTableKeyedPart('selectAllCheckbox', props, 'span')
    },
  })
}

export interface DataTableSelectAllCheckboxState extends DataTableCheckboxState {}

export interface DataTableSelectAllCheckboxProps
  extends
    PartProps<DataTableSelectAllCheckboxState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace DataTableSelectAllCheckbox {
  export type State = DataTableSelectAllCheckboxState
  export type Props = DataTableSelectAllCheckboxProps
}
