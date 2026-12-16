'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridKeyedPart } from '../root/TreegridRoot'

/**
 * The title of the treegrid: it names the treegrid unless `aria-label` or `aria-labelledby` is
 * passed to the root. Place it as the first child of `Treegrid.Root`.
 * Renders a `<caption>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridCaption(
  componentProps: TreegridCaption.Props & React.RefAttributes<HTMLTableCaptionElement>,
) {
  return useTreegridKeyedPart('caption', componentProps, 'caption')
}

export interface TreegridCaptionState {}

export interface TreegridCaptionProps extends BaseUIComponentProps<
  'caption',
  TreegridCaptionState
> {}

export namespace TreegridCaption {
  export type State = TreegridCaptionState
  export type Props = TreegridCaptionProps
}
