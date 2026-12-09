import { createUniqueId, merge } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { DataTableSection } from '@hamur/ui-core'
import { dataTablePrimitive } from '@hamur/ui-dom/data-table-primitive'
import type {
  DataTableCheckboxPart,
  DataTableHeaderPart,
  DataTableRowPart,
} from '@hamur/ui-dom/data-table-primitive'
import type { JSX } from '@solidjs/web'
import { createPartContext } from '../internals/context'
import { useSettled } from '../internals/hydration'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing DataTable.Root. */
export const useDataTableInstance = () => useRootInstance(dataTablePrimitive, 'DataTable')

export interface DataTableSectionContext {
  readonly section: DataTableSection
}

const section = createPartContext<DataTableSectionContext>('')

export const DataTableSectionContextProvider = section.Context

export const useOptionalDataTableSectionContext = section.useOptional

const BODY: DataTableSectionContext = { section: 'body' }

export function useDataTableSectionContext(part: string, inBody = false) {
  const context = section.useOptional()
  if (context === null) {
    if (inBody) {
      return BODY
    }
    throw new Error(
      `Base UI: DataTableSectionContext is missing. <DataTable.${part}> must be placed within ` +
        '<DataTable.Header>, <DataTable.Body> or <DataTable.Footer>.',
    )
  }
  return context
}

const row = createPartContext<Accessor<DataTableRowPart>>('')

export const DataTableRowContextProvider = row.Context

export function useDataTableRowContext(part: string) {
  const context = row.useOptional()
  if (context === null) {
    throw new Error(
      `Base UI: DataTableRowContext is missing. <DataTable.${part}> must be placed within ` +
        '<DataTable.Row>.',
    )
  }
  return context
}

const columnHeader = createPartContext<Accessor<DataTableHeaderPart>>('')

export const DataTableColumnHeaderContextProvider = columnHeader.Context

export function useDataTableColumnHeaderContext(part: string) {
  const context = columnHeader.useOptional()
  if (context === null) {
    throw new Error(
      `Base UI: DataTableColumnHeaderContext is missing. <DataTable.${part}> must be placed ` +
        'within <DataTable.ColumnHeader>.',
    )
  }
  return context
}

const checkbox = createPartContext<Accessor<DataTableCheckboxPart>>(
  'Base UI: DataTableCheckboxContext is missing. <DataTable.CheckboxIndicator> must be ' +
    'placed within <DataTable.RowCheckbox> or <DataTable.SelectAllCheckbox>.',
)

export const DataTableCheckboxContextProvider = checkbox.Context
export const useDataTableCheckboxContext = checkbox.use

/** A part with a key of its own, which may be rendered any number of times. */
export function useDataTableKeyedPart(slot: string, props: object, tag: string) {
  return usePart(
    useDataTableInstance(),
    slot,
    merge(props, { key: createUniqueId() }) as UsePartProps,
    tag,
  )
}

/** A cell part: placed in a Row (or the Empty row), whose `row` it reads. */
export function useDataTableCellPart(
  slot: string,
  part: string,
  props: object,
  tag: string,
  key = createUniqueId(),
  own?: Accessor<DataTableRowPart>,
) {
  const instance = useDataTableInstance()
  const current = own ?? useDataTableRowContext(part)
  const content = usePart(
    instance,
    slot,
    merge(props, {
      key,
      get row() {
        return current()
      },
    }) as UsePartProps,
    tag,
  )
  if (slot !== 'cell' && slot !== 'rowHeader') {
    return content
  }
  const settled = useSettled()
  let anchor: Text | undefined
  const windowedAnchor = () =>
    settled() && current().columnStart != null
      ? (anchor ??= document.createTextNode(''))
      : undefined
  return [content, windowedAnchor] as unknown as JSX.Element
}
