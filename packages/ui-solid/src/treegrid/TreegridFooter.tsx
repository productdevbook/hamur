import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { TreegridSectionContextProvider, useTreegridKeyedPart } from './context'

const CONTEXT = { section: 'footer' } as const

/**
 * The footer row group: summary rows.
 * Renders a `<tfoot>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridFooter(props: TreegridFooterProps): JSX.Element {
  return createComponent(TreegridSectionContextProvider, {
    value: CONTEXT,
    get children() {
      return useTreegridKeyedPart('footer', props, 'tfoot')
    },
  })
}

export interface TreegridFooterState {}

export interface TreegridFooterProps
  extends
    PartProps<TreegridFooterState>,
    Omit<JSX.HTMLAttributes<HTMLTableSectionElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreegridFooter {
  export type State = TreegridFooterState
  export type Props = TreegridFooterProps
}
