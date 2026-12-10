import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import type { UsePartProps } from '../internals/primitive'
import { TagListPart } from '../internals/tag-list'
import type { TagsInputTagState } from './TagsInputTag'

/**
 * The one cell of a tag: its text, its edit input and its remove button.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputTagContent(props: TagsInputTagContentProps): JSX.Element {
  return TagListPart(tagsInputPrimitive, 'TagsInput', 'tagContent', props as UsePartProps, 'div')
}

export interface TagsInputTagContentState extends TagsInputTagState {}

export interface TagsInputTagContentProps
  extends
    PartProps<TagsInputTagContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TagsInputTagContent {
  export type State = TagsInputTagContentState
  export type Props = TagsInputTagContentProps
}
