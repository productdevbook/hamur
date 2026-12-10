'use client'
import type * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagsInputTagState } from '../tag/TagsInputTag'
import { useTagListPart } from '../../internals/tag-list/tagParts'
/**
 * The text field that edits a tag in place. Rendered only while its tag is being edited, in
 * place of `TagsInput.TagText`: Enter or a blur saves, Escape cancels.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputTagEditInput = function TagsInputTagEditInput(
  componentProps: TagsInputTagEditInput.Props,
) {
  return useTagListPart(tagsInputPrimitive, 'TagsInput', 'tagEditInput', componentProps, 'input')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputTagEditInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface TagsInputTagEditInputState extends TagsInputTagState {}

export interface TagsInputTagEditInputProps extends BaseUIComponentProps<
  'input',
  TagsInputTagEditInputState
> {}

export namespace TagsInputTagEditInput {
  export type State = TagsInputTagEditInputState
  export type Props = TagsInputTagEditInputProps
}
