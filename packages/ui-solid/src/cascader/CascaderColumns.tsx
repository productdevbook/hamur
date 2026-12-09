import { createComponent, createMemo, For, merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CascaderColumn } from '@hamur/ui-core'
import { cascaderColumnsOf } from '@hamur/ui-dom/cascader'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CascaderColumnsContext, CascaderPopupContext, useCascaderInstance } from './context'

const ROOT_COLUMN = Symbol('root')
const RESULTS_COLUMN = Symbol('results')

/** A column is the same column while it shows the same parent's children (or the results). */
const columnKey = (column: CascaderColumn) =>
  column.results ? RESULTS_COLUMN : column.parent === null ? ROOT_COLUMN : column.parent

/** The column a function child receives: its fields follow the column kept at its key. */
function liveColumn(column: () => CascaderColumn): CascaderColumn {
  return {
    get level() {
      return column().level
    },
    get parent() {
      return column().parent
    },
    get items() {
      return column().items
    },
    get results() {
      return column().results
    },
    get loading() {
      return column().loading
    },
  }
}

/**
 * The tree: the columns of the open path side by side, or the search results, followed by its
 * status region. Without `Cascader.Popup` around it, it is the control itself.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderColumns(props: CascaderColumnsProps): JSX.Element {
  const instance = useCascaderInstance('Columns')
  const inPopup = useContext(CascaderPopupContext)
  if (!instance) return null
  const id = useBaseUiId(() => props.id)
  const columns = useSelect(instance, cascaderColumnsOf)
  return createComponent(CascaderColumnsContext, {
    value: {
      get treeId() {
        return id()
      },
    },
    get children() {
      // Read once, under the provider so the columns and items inside read its context: a JSX
      // children getter creates its nodes on every read.
      const children = createMemo(() => props.children)
      return [
        usePart(
          instance,
          'columns',
          merge(props, {
            inPopup,
            get id() {
              return id()
            },
            get children() {
              const child = children()
              // A function without parameters is an accessor of JSX, not a template.
              if (typeof child === 'function' && child.length > 0) {
                const template = child as (column: CascaderColumn) => JSX.Element
                return (
                  <For each={columns() as CascaderColumn[]} keyed={columnKey}>
                    {(column: () => CascaderColumn) => untrack(() => template(liveColumn(column)))}
                  </For>
                )
              }
              return child
            },
          }) as UsePartProps,
          'div',
        ),
        usePart(instance, 'columnsStatus', {}, 'div'),
      ]
    },
  }) as unknown as JSX.Element
}

export interface CascaderColumnsState {
  /**
   * Whether the cascader is disabled.
   */
  disabled: boolean
  /**
   * Whether several items can be selected.
   */
  multiple: boolean
  /**
   * Whether the search results are shown in place of the columns.
   */
  filtering: boolean
  /**
   * Whether there is nothing to show.
   */
  empty: boolean
}

export interface CascaderColumnsProps
  extends
    Omit<PartProps<CascaderColumnsState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
  /**
   * The columns: nodes, or a function that renders each column of the open path.
   */
  children?: JSX.Element | ((column: CascaderColumn) => JSX.Element)
}

export namespace CascaderColumns {
  export type State = CascaderColumnsState
  export type Props = CascaderColumnsProps
}
