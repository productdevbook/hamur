import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { TagListPart } from '../internals/tag-list'
import type { UsePartProps } from '../internals/primitive'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { TagGroupTagState } from './TagGroupTag'

/**
 * The text of a tag: it names the tag. Renders `String(value)` when it has no children.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export function TagGroupTagText(props: TagGroupTagTextProps): JSX.Element {
  return TagListPart(tagGroupPrimitive, 'TagGroup', 'tagText', props as UsePartProps, 'span')
}

export interface TagGroupTagTextState extends TagGroupTagState {}

export interface TagGroupTagTextProps
  extends
    PartProps<TagGroupTagTextState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace TagGroupTagText {
  export type State = TagGroupTagTextState
  export type Props = TagGroupTagTextProps
}
