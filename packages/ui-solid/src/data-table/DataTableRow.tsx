import { createComponent, createMemo, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import type { DataTableActionDetails } from '@hamur/ui-dom'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import {
  DataTableRowContextProvider,
  useDataTableInstance,
  useDataTableSectionContext,
  useOptionalDataTableSectionContext,
} from './context'

const styleText = (style: unknown) =>
  typeof style === 'object' && style ? styleToString(style as Record<string, unknown>) : style

/**
 * A row of the table, in its header, body or footer.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRow(props: DataTableRowProps): JSX.Element {
  const instance = useDataTableInstance()
  const outerSection = useOptionalDataTableSectionContext()?.section
  const virtualRow = useVirtualizerItem(outerSection !== 'header' && outerSection !== 'footer')
  const { section } = useDataTableSectionContext('Row', virtualRow != null)
  const key = createUniqueId()
  const index = () => props.index ?? virtualRow?.index
  const row = createMemo(() => ({
    key,
    section,
    value: props.value,
    disabled: props.disabled ?? false,
    selectable: props.selectable ?? true,
    index: index(),
    columnStart: virtualRow?.props.columnStart,
    columnEnd: virtualRow?.props.columnEnd,
  }))
  const virtualProps = () => {
    const { ref: _ref, ...rest } = virtualRow?.elementProps ?? {}
    return rest
  }
  const own = merge(virtualProps, props, {
    key,
    section,
    get index() {
      return index()
    },
    get ref() {
      return [props.ref, untrack(() => virtualRow?.elementProps.ref)]
    },
    get style() {
      const virtual = virtualRow?.elementProps.style
      const author = props.style
      if (!virtual) return author
      return (state: DataTableRowState) => {
        const text = styleText(typeof author === 'function' ? author(state) : author)
        return text ? `${styleText(virtual)};${text}` : styleText(virtual)
      }
    },
  })
  return createComponent(DataTableRowContextProvider, {
    value: row,
    get children() {
      return usePart(instance, 'row', own as unknown as UsePartProps, 'tr')
    },
  })
}

export interface DataTableRowState {
  /**
   * Whether the row is selected.
   */
  selected: boolean
  /**
   * Whether the row should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether focus is in one of the row's cells (grid mode).
   */
  highlighted: boolean
}

export interface DataTableRowProps
  extends
    PartProps<DataTableRowState>,
    Omit<JSX.HTMLAttributes<HTMLTableRowElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A unique value that identifies this row. Required in `DataTable.Body`; header and footer
   * rows take none.
   */
  value?: any
  /**
   * The row's name in the announcements, when it has no `DataTable.RowHeader`.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. In grid mode the row stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the row can be selected, in a table that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Grid mode only: called when the row is activated (Enter on a cell without controls, or a
   * press that does not select).
   */
  onAction?: ((eventDetails: DataTableActionDetails) => void) | undefined
  /**
   * Virtualized only: the position of the row in `rows`.
   */
  index?: number | undefined
}

export namespace DataTableRow {
  export type State = DataTableRowState
  export type Props = DataTableRowProps
  export type ActionDetails = DataTableActionDetails
}
