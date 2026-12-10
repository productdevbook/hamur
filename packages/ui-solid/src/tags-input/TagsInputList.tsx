import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TagsInputRootState } from './TagsInputRoot'

/**
 * The tags: a grid with one row per tag, a group while there are none. Place it before the
 * Input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputList(props: TagsInputListProps): JSX.Element {
  return usePart(
    useRootInstance(tagsInputPrimitive, 'TagsInput'),
    'list',
    props as UsePartProps,
    'div',
  )
}

export interface TagsInputListState extends TagsInputRootState {}

export interface TagsInputListProps
  extends
    PartProps<TagsInputListState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TagsInputList {
  export type State = TagsInputListState
  export type Props = TagsInputListProps
}
