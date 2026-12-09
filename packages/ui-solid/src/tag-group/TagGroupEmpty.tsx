import type { JSX } from '@solidjs/web'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/**
 * Content shown while the group has no tags. Renders nothing otherwise. It has no ARIA role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export function TagGroupEmpty(props: TagGroupEmptyProps): JSX.Element {
  return usePart(
    useRootInstance(tagGroupPrimitive, 'TagGroup'),
    'empty',
    props as UsePartProps,
    'div',
  )
}

export interface TagGroupEmptyState {}

export interface TagGroupEmptyProps
  extends
    PartProps<TagGroupEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TagGroupEmpty {
  export type State = TagGroupEmptyState
  export type Props = TagGroupEmptyProps
}
