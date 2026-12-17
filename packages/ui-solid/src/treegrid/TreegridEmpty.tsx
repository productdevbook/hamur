import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TreegridRowPart } from '@hamur/ui-dom/treegrid-primitive'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  TreegridRowContextProvider,
  useTreegridInstance,
  useTreegridSectionContext,
} from './context'

/**
 * The row shown while there are no items; put a `Treegrid.Cell` with `colSpan` inside. It is not
 * a grid row: arrows skip it, and its controls are reached by Tab. Renders nothing otherwise.
 * Place it inside `Treegrid.Body`.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridEmpty(props: TreegridEmptyProps): JSX.Element {
  const instance = useTreegridInstance()
  useTreegridSectionContext('Empty')
  const key = createUniqueId()
  const row: TreegridRowPart = { key, section: 'body', placeholder: true }
  return createComponent(TreegridRowContextProvider, {
    value: () => row,
    get children() {
      return usePart(instance, 'empty', merge(props, { key }) as UsePartProps, 'tr')
    },
  })
}

export interface TreegridEmptyState {}

export interface TreegridEmptyProps
  extends
    PartProps<TreegridEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLTableRowElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreegridEmpty {
  export type State = TreegridEmptyState
  export type Props = TreegridEmptyProps
}
