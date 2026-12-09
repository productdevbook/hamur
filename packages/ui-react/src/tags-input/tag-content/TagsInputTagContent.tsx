'use client'
import type * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagsInputTagState } from '../tag/TagsInputTag'
import { useTagListPart } from '../../internals/tag-list/tagParts'
/**
 * The one cell of a tag: its text, its edit input and its remove button.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputTagContent = function TagsInputTagContent(
  componentProps: TagsInputTagContent.Props,
) {
  return useTagListPart(tagsInputPrimitive, 'TagsInput', 'tagContent', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputTagContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagsInputTagContentState extends TagsInputTagState {}

export interface TagsInputTagContentProps extends BaseUIComponentProps<
  'div',
  TagsInputTagContentState
> {}

export namespace TagsInputTagContent {
  export type State = TagsInputTagContentState
  export type Props = TagsInputTagContentProps
}
