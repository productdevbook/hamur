'use client'
import type * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagsInputTagState } from '../tag/TagsInputTag'
import { useTagListPart } from '../../internals/tag-list/tagParts'
/**
 * The text of a tag: it names the tag. Renders the tag's value when it has no children, and is
 * not rendered while the tag is being edited.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputTagText = function TagsInputTagText(componentProps: TagsInputTagText.Props) {
  return useTagListPart(tagsInputPrimitive, 'TagsInput', 'tagText', componentProps, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputTagText.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface TagsInputTagTextState extends TagsInputTagState {}

export interface TagsInputTagTextProps extends BaseUIComponentProps<
  'span',
  TagsInputTagTextState
> {}

export namespace TagsInputTagText {
  export type State = TagsInputTagTextState
  export type Props = TagsInputTagTextProps
}
