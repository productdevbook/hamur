import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreegridKeyedPart } from './context'

/**
 * The title of the treegrid: it names the treegrid unless `aria-label` or `aria-labelledby` is
 * passed to the root. Place it as the first child of `Treegrid.Root`.
 * Renders a `<caption>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridCaption(props: TreegridCaptionProps): JSX.Element {
  return useTreegridKeyedPart('caption', props, 'caption')
}

export interface TreegridCaptionState {}

export interface TreegridCaptionProps
  extends
    PartProps<TreegridCaptionState>,
    Omit<
      JSX.HTMLAttributes<HTMLTableCaptionElement>,
      'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  id?: string | undefined
}

export namespace TreegridCaption {
  export type State = TreegridCaptionState
  export type Props = TreegridCaptionProps
}
