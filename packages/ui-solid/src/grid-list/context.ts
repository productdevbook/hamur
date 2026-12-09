import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { GridListRow } from '@hamur/ui-dom/grid-list'
import { gridListPrimitive } from '@hamur/ui-dom/grid-list'
import { createPartContext } from '../internals/context'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing GridList.Root. */
export const useGridListInstance = () => useRootInstance(gridListPrimitive, 'GridList')

/** The Item's row, as an accessor: its key, value and own `disabled` and `selectable`. */
const item = createPartContext<() => GridListRow>(
  'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
)

export const GridListItemContextProvider = item.Context
export const useGridListItemRow = item.use

/** The enclosing Group. */
const group = createPartContext<{ readonly key: string }>(
  'Base UI: GridListGroupContext is missing. GridListGroup parts must be placed within <GridList.Group>.',
)

export const GridListGroupContextProvider = group.Context
export const useGridListGroup = group.use

/** A part placed in an Item: the Item's row as its `row` prop. */
export function useGridListItemPart(slot: string, props: object, tag: string): JSX.Element {
  const instance = useGridListInstance()
  const row = useGridListItemRow()
  return usePart(
    instance,
    slot,
    merge(props, {
      key: createUniqueId(),
      get row() {
        return row()
      },
    }) as UsePartProps,
    tag,
  )
}
