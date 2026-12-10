import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import type { UsePartProps } from '../internals/primitive'
import { TagListPart } from '../internals/tag-list'
import type { TagsInputTagState } from './TagsInputTag'

/**
 * The text field that edits a tag in place. Rendered only while its tag is being edited, in
 * place of `TagsInput.TagText`: Enter or a blur saves, Escape cancels.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputTagEditInput(props: TagsInputTagEditInputProps): JSX.Element {
  return TagListPart(
    tagsInputPrimitive,
    'TagsInput',
    'tagEditInput',
    props as UsePartProps,
    'input',
  )
}

export interface TagsInputTagEditInputState extends TagsInputTagState {}

export interface TagsInputTagEditInputProps
  extends
    PartProps<TagsInputTagEditInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TagsInputTagEditInput {
  export type State = TagsInputTagEditInputState
  export type Props = TagsInputTagEditInputProps
}
