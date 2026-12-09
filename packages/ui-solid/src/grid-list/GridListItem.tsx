import { createComponent, createMemo, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { GridListDropPosition } from '@hamur/ui-core'
import type { GridListActionDetails } from '@hamur/ui-dom/grid-list'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import { GridListItemContextProvider, useGridListInstance } from './context'

/**
 * A row of the grid list, with its one cell (`GridList.ItemContent`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItem(props: GridListItemProps): JSX.Element {
  const instance = useGridListInstance()
  const virtualRow = useVirtualizerItem()
  const key = createUniqueId()
  const row = createMemo(() => ({
    key,
    value: props.value,
    disabled: props.disabled ?? false,
    selectable: props.selectable ?? true,
  }))
  return createComponent(GridListItemContextProvider, {
    value: row,
    get children() {
      return usePart(
        instance,
        'item',
        merge(props, {
          key,
          get index() {
            return props.index ?? virtualRow?.index
          },
        }) as UsePartProps,
        'div',
      )
    },
  })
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

export interface GridListItemProps
  extends
    PartProps<GridListItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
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
