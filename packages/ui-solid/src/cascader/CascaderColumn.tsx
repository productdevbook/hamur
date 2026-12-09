import {
  createComponent,
  createEffect,
  createMemo,
  createUniqueId,
  For,
  merge,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { defaultItemEquality } from '@hamur/ui-core'
import type { CascaderColumn as CascaderColumnData } from '@hamur/ui-core'
import type { CascaderOptions } from '@hamur/ui-dom/cascader'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { VirtualizerHostProvider, useVirtualizerHost } from '../virtualizer/context'
import {
  CascaderColumnContext,
  CascaderColumnsContext,
  cascaderApi,
  useCascaderInstance,
} from './context'

const selectRevision = (state: { revision: number }) => state.revision
const selectEquality = (_: unknown, options: CascaderOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality

/**
 * One column: the first level, the children of an item on the open path, or the search results.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderColumn(props: CascaderColumnProps): JSX.Element {
  const instance = useCascaderInstance('Column')
  const columns = useContext(CascaderColumnsContext)
  if (!instance) return null
  const api = cascaderApi(instance)
  // The column a function child gets reads the keyed list through getters: the parts evaluate
  // a plain copy, which this memo follows.
  const column = createMemo((): CascaderColumnData => {
    const { level, parent, items, results, loading } = props.column
    return { level, parent, items, results, loading }
  })
  const revision = useSelect(instance, selectRevision)
  const isEqual = useSelect(instance, selectEquality)
  const virtualizer = useVirtualizerHost({ componentName: 'Cascader', itemAria: 'set' })
  createEffect(
    () => (column().results ? 1 : column().level),
    (level) => api.columns.add(level, virtualizer.registry),
  )
  const virtualizerState = createMemo(() => {
    const items = column().items
    let activeIndex = -1
    if (virtualizer.active()) {
      revision()
      const highlighted = api.controller.getHighlightedValue()
      if (highlighted !== undefined) {
        activeIndex = items.findIndex((item) => isEqual()(item, highlighted))
      }
    }
    return {
      collection: items,
      groups: null,
      activeItem: activeIndex === -1 ? null : { index: activeIndex, scroll: false },
      columns: null,
    }
  })
  return createComponent(CascaderColumnContext, {
    value: column,
    get children() {
      return createComponent(VirtualizerHostProvider, {
        host: virtualizer.host,
        state: virtualizerState,
        get children() {
          // Read once, under the provider so the items inside read its context: a JSX children
          // getter creates its nodes on every read.
          const children = createMemo(() => props.children)
          return usePart(
            instance,
            'column',
            merge(props, {
              partKey: createUniqueId(),
              get column() {
                return column()
              },
              get treeId() {
                return columns.treeId
              },
              get children() {
                const child = children()
                // A function without parameters is an accessor of JSX, not a template.
                if (typeof child === 'function' && child.length > 0) {
                  const template = child as (item: any, index: number) => JSX.Element
                  // Each item keeps its element while the column changes, as keyed items do in React.
                  return (
                    <For each={column().items}>
                      {(item: any, index: () => number) => untrack(() => template(item, index()))}
                    </For>
                  )
                }
                return child
              },
            }) as UsePartProps,
            'div',
          )
        },
      })
    },
  }) as unknown as JSX.Element
}

export interface CascaderColumnState {
  /**
   * The level of the column's items; the results are level 1.
   */
  level: number
  /**
   * Whether the column holds the search results.
   */
  results: boolean
  /**
   * Whether the parent's children are loading.
   */
  loading: boolean
  /**
   * Whether the column has no items.
   */
  empty: boolean
}

export interface CascaderColumnProps
  extends
    Omit<PartProps<CascaderColumnState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The column to render, as `Cascader.Columns` hands it over.
   */
  column: CascaderColumnData
  /**
   * The items: nodes, or a function that renders each item of the column.
   */
  children?: JSX.Element | ((item: any, index: number) => JSX.Element)
}

export namespace CascaderColumn {
  export type State = CascaderColumnState
  export type Props = CascaderColumnProps
  export type Data = CascaderColumnData
}
