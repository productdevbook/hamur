import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { TreegridSectionContextProvider, useTreegridKeyedPart } from './context'

const CONTEXT = { section: 'header' } as const

/**
 * The header row group: the rows of column headers.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridHeader(props: TreegridHeaderProps): JSX.Element {
  return createComponent(TreegridSectionContextProvider, {
    value: CONTEXT,
    get children() {
      return useTreegridKeyedPart('header', props, 'thead')
    },
  })
}

export interface TreegridHeaderState {}

export interface TreegridHeaderProps
  extends
    PartProps<TreegridHeaderState>,
    Omit<JSX.HTMLAttributes<HTMLTableSectionElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreegridHeader {
  export type State = TreegridHeaderState
  export type Props = TreegridHeaderProps
}
