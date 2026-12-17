import { createComponent, createMemo, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import type { TreeRow } from '@hamur/ui-core'
import type { TreegridActionDetails } from '@hamur/ui-dom'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import {
  TreegridRowContextProvider,
  useOptionalTreegridSectionContext,
  useTreegridInstance,
  useTreegridSectionContext,
} from './context'

const styleText = (style: unknown) =>
  typeof style === 'object' && style ? styleToString(style as Record<string, unknown>) : style

/**
 * A row of the treegrid: in the body, one visible row of the tree, which takes focus before its
 * cells; in the header and footer, a row of cells.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRow(props: TreegridRowProps): JSX.Element {
  const instance = useTreegridInstance()
  const outerSection = useOptionalTreegridSectionContext()?.section
  const virtualRow = useVirtualizerItem(outerSection !== 'header' && outerSection !== 'footer')
  const { section } = useTreegridSectionContext('Row', virtualRow != null)
  const key = createUniqueId()
  const index = () => props.index ?? virtualRow?.index
  const row = createMemo(() => ({
    key,
    section,
    row: props.row,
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
      return (state: TreegridRowState) => {
        const text = styleText(typeof author === 'function' ? author(state) : author)
        return text ? `${styleText(virtual)};${text}` : styleText(virtual)
      }
    },
  })
  return createComponent(TreegridRowContextProvider, {
    value: row,
    get children() {
      return usePart(instance, 'row', own as unknown as UsePartProps, 'tr')
    },
  })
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

export interface TreegridRowProps
  extends
    PartProps<TreegridRowState>,
    Omit<JSX.HTMLAttributes<HTMLTableRowElement>, 'class' | 'style' | 'ref' | 'children'> {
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
