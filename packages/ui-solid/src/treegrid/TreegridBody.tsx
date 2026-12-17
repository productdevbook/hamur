import { createComponent, createEffect, createMemo, For, merge, untrack } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TreeRow } from '@hamur/ui-core'
import { getVirtualizerValueKey } from '@hamur/ui-dom'
import type { TreegridOptions } from '@hamur/ui-dom/treegrid-primitive'
import type { PartProps } from '../internals/Element'
import {
  TreegridSectionContextProvider,
  useTreegridInstance,
  useTreegridKeyedPart,
} from './context'
import { useTreegridRows } from './TreegridRoot'

const CONTEXT = { section: 'body' } as const

interface Entry {
  readonly key: string | number
  readonly row: TreeRow<any>
  readonly index: number
}

/**
 * The body row group. A function child is called for each visible row in order, and renders its
 * `Treegrid.Row`; other children (`Treegrid.Empty`, a Virtualizer) render as they are.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridBody(props: TreegridBodyProps): JSX.Element {
  const instance = useTreegridInstance()
  const rows = useTreegridRows(instance)
  const entries = createMemo(() => {
    const { itemToStringValue } = instance.options as unknown as TreegridOptions
    return rows().map((row, index): Entry => ({
      key: itemToStringValue?.(row.value) ?? getVirtualizerValueKey(row.value, index),
      row,
      index,
    }))
  })
  const eachRow = (render: TreegridBodyRenderRow) =>
    createComponent(For, {
      get each() {
        return entries()
      },
      keyed: (entry: Entry) => entry.key,
      children: (entry: Accessor<Entry>) =>
        untrack(() => {
          const row = { ...entry().row }
          createEffect(
            () => entry().row,
            (next) => void Object.assign(row, next),
          )
          return render(row, entry().index)
        }),
    })
  // A function with no parameters is an accessor of JSX, which may itself hold the row function.
  const resolve = (child: unknown): unknown => {
    if (Array.isArray(child)) return child.map(resolve)
    if (typeof child !== 'function') return child
    if (child.length > 0) return eachRow(child as TreegridBodyRenderRow)
    return () => resolve(child())
  }
  const own = merge(props, {
    get children() {
      return resolve(props.children)
    },
  })
  return createComponent(TreegridSectionContextProvider, {
    value: CONTEXT,
    get children() {
      return useTreegridKeyedPart('body', own, 'tbody')
    },
  })
}

export type TreegridBodyRenderRow = (row: TreeRow<any>, index: number) => JSX.Element

export interface TreegridBodyState {}

export interface TreegridBodyProps
  extends
    Omit<PartProps<TreegridBodyState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLTableSectionElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A function of each visible row and its index that renders its `Treegrid.Row`, and other
   * children such as `Treegrid.Empty`.
   */
  children?: TreegridBodyRenderRow | JSX.Element | Array<TreegridBodyRenderRow | JSX.Element>
}

export namespace TreegridBody {
  export type State = TreegridBodyState
  export type Props = TreegridBodyProps
  export type RenderRow = TreegridBodyRenderRow
}
