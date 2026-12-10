import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import type { UsePartProps } from '../internals/primitive'
import { TagListPart } from '../internals/tag-list'
import type { TagsInputTagState } from './TagsInputTag'

/**
 * The text of a tag: it names the tag. Renders the tag's value when it has no children, and is
 * not rendered while the tag is being edited.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputTagText(props: TagsInputTagTextProps): JSX.Element {
  return TagListPart(tagsInputPrimitive, 'TagsInput', 'tagText', props as UsePartProps, 'span')
}

export interface TagsInputTagTextState extends TagsInputTagState {}

export interface TagsInputTagTextProps
  extends
    PartProps<TagsInputTagTextState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace TagsInputTagText {
  export type State = TagsInputTagTextState
  export type Props = TagsInputTagTextProps
}
