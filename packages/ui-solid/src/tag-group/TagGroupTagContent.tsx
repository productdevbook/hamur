import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { TagListPart } from '../internals/tag-list'
import type { UsePartProps } from '../internals/primitive'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { TagGroupTagState } from './TagGroupTag'

/**
 * The one cell of a tag: its text and its remove button.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export function TagGroupTagContent(props: TagGroupTagContentProps): JSX.Element {
  return TagListPart(tagGroupPrimitive, 'TagGroup', 'tagContent', props as UsePartProps, 'div')
}

export interface TagGroupTagContentState extends TagGroupTagState {}

export interface TagGroupTagContentProps
  extends
    PartProps<TagGroupTagContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TagGroupTagContent {
  export type State = TagGroupTagContentState
  export type Props = TagGroupTagContentProps
}
