'use client'
import * as React from 'react'
import type { TreeRow } from '@hamur/ui-core'
import type { TreegridActionDetails } from '@hamur/ui-dom/treegrid'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useTreegridInstance } from '../root/TreegridRoot'
import { TreegridSectionContext, useTreegridSectionContext } from '../body/TreegridSectionContext'
import { TreegridRowContext } from './TreegridRowContext'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'

/**
 * A row of the treegrid: in the body, one visible row of the tree, which takes focus before its
 * cells; in the header and footer, a row of cells.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRow(
  componentProps: TreegridRow.Props & React.RefAttributes<HTMLTableRowElement>,
) {
  const instance = useTreegridInstance()
  const outerSection = React.useContext(TreegridSectionContext)?.section
  const virtualRow = useVirtualizerItem(outerSection !== 'header' && outerSection !== 'footer')
  const { section } = useTreegridSectionContext('Row', virtualRow != null)
  const partKey = React.useId()
  const tree = componentProps.row
  const index = componentProps.index ?? virtualRow?.index
  const { ref: measureRef, ...virtualProps } = (virtualRow?.elementProps ?? {}) as {
    ref?: React.Ref<HTMLElement>
    style?: React.CSSProperties
  }
  const columnStart = virtualRow?.props.columnStart
  const columnEnd = virtualRow?.props.columnEnd
  const row = React.useMemo(
    () => ({ key: partKey, section, row: tree, index, columnStart, columnEnd }),
    [partKey, section, tree, index, columnStart, columnEnd],
  )
  const { style } = componentProps
  const virtualStyle = virtualProps.style
  const own = {
    ...virtualProps,
    ...componentProps,
    partKey,
    section,
    index,
    ref: [componentProps.ref, measureRef],
    style:
      virtualStyle && style
        ? (state: TreegridRow.State) => ({
            ...virtualStyle,
            ...(typeof style === 'function' ? style(state) : style),
          })
        : (style ?? virtualStyle),
  }
  return (
    <TreegridRowContext.Provider value={row}>
      {usePart(instance, 'row', own as unknown as UsePartProps, 'tr')}
    </TreegridRowContext.Provider>
  )
}

export interface TreegridRowState {
  /**
   * Whether the row is expanded.
   */
  expanded: boolean
  /**
   * Whether the row has no children.
   */
  leaf: boolean
  /**
   * The row's level in the tree, from 1; 0 in the header and footer.
   */
  level: number
  /**
   * Whether the row is selected.
   */
  selected: boolean
  /**
   * Whether the row should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether focus is on the row or in one of its cells.
   */
  highlighted: boolean
  /**
   * Whether the row's children are loading.
   */
  loading: boolean
  /**
   * Whether loading the row's children failed.
   */
  loadError: boolean
}

export interface TreegridRowProps extends BaseUIComponentProps<'tr', TreegridRowState> {
  children?: React.ReactNode
  /**
   * The visible row `Treegrid.Body`'s children function gives. Required in the body; header and
   * footer rows take none.
   */
  row?: TreeRow<any> | undefined
  /**
   * The row's name for typeahead and the announcements. By default the text of its
   * `Treegrid.RowHeader`.
   */
  label?: string | undefined
  /**
   * Called when the row is activated: Enter on the row or on a cell without controls, or a press
   * that does not select.
   */
  onAction?: ((eventDetails: TreegridActionDetails) => void) | undefined
  /**
   * Virtualized only: the position of the row among the visible rows.
   */
  index?: number | undefined
}

export namespace TreegridRow {
  export type State = TreegridRowState
  export type Props = TreegridRowProps
  export type ActionDetails = TreegridActionDetails
}
