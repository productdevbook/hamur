import {
  DataTableBody,
  DataTableCaption,
  DataTableCell,
  DataTableCheckboxIndicator,
  DataTableColumnHeader,
  DataTableEmpty,
  DataTableFooter,
  DataTableHeader,
  DataTableRoot,
  DataTableRow,
  DataTableRowCheckbox,
  DataTableRowHeader,
  DataTableSelectAllCheckbox,
  DataTableSortIndicator,
  DataTableSortTrigger,
} from '../../../../src/data-table'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const DataTable = {
  Root: part(DataTableRoot, 'table', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onSortChange: ['sortChange', (event) => [event.value, event.details]],
    onRowHighlighted: ['rowHighlighted', (event) => [event.value, event.details]],
  }),
  Caption: part(DataTableCaption, 'caption'),
  Header: part(DataTableHeader, 'thead'),
  Body: part(DataTableBody, 'tbody'),
  Footer: part(DataTableFooter, 'tfoot'),
  Row: part(DataTableRow, 'tr'),
  ColumnHeader: part(DataTableColumnHeader, 'th'),
  RowHeader: part(DataTableRowHeader, 'th'),
  Cell: part(DataTableCell, 'td'),
  SortTrigger: part(DataTableSortTrigger, 'button'),
  SortIndicator: part(DataTableSortIndicator, 'span'),
  RowCheckbox: part(DataTableRowCheckbox, 'span'),
  SelectAllCheckbox: part(DataTableSelectAllCheckbox, 'span'),
  CheckboxIndicator: part(DataTableCheckboxIndicator, 'span'),
  Empty: part(DataTableEmpty, 'tr'),
}
