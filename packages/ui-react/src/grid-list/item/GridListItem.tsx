'use client'
import * as React from 'react'
import type { GridListDropPosition } from '@hamur/ui-core'
import type { GridListActionDetails } from '@hamur/ui-dom/grid-list'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { GridListItemContext, useGridListInstance } from '../root/GridListRoot'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'

/**
 * A row of the grid list, with its one cell (`GridList.ItemContent`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItem(props: GridListItem.Props & React.RefAttributes<HTMLDivElement>) {
  const instance = useGridListInstance()
  const virtualRow = useVirtualizerItem()
  const partKey = React.useId()
  const { value, disabled = false, selectable = true } = props
  const row = React.useMemo(
    () => ({ key: partKey, value, disabled, selectable }),
    [partKey, value, disabled, selectable],
  )
  const own = { ...props, partKey, index: props.index ?? virtualRow?.index }
  return (
    <GridListItemContext.Provider value={row}>
      {usePart(instance, 'item', own as unknown as UsePartProps, 'div')}
    </GridListItemContext.Provider>
  )
}

export interface GridListItemState {
  /**
   * Whether the row is selected.
   */
  selected: boolean
  /**
   * Whether focus is on the row or inside it.
   */
  highlighted: boolean
  /**
   * Whether the row should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the row is being moved.
   */
  moving: boolean
  /**
   * Where a dragged row would land relative to this one.
   */
  dropTarget: GridListDropPosition | null
  /**
   * Whether the row is being dragged.
   */
  dragging: boolean
}

export interface GridListItemProps extends BaseUIComponentProps<'div', GridListItemState> {
  children?: React.ReactNode
  /**
   * A unique value that identifies this row.
   */
  value: any
  /**
   * Overrides the text that typeahead matches and the announcements read. By default the text
   * of `GridList.ItemText`.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. The row stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the row can be selected, in a list that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Called when the row is activated: Enter, or a press or Space on a row that does not select.
   */
  onAction?: ((eventDetails: GridListActionDetails) => void) | undefined
  /**
   * Virtualized only: the position of the row in `items`.
   */
  index?: number | undefined
}

export namespace GridListItem {
  export type State = GridListItemState
  export type Props = GridListItemProps
  export type ActionDetails = GridListActionDetails
}
