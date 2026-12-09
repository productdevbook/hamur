'use client'
import type * as React from 'react'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagGroupTagState } from '../tag/TagGroupTag'
import { useTagListPart } from '../../internals/tag-list/tagParts'

/**
 * The one cell of a tag: its text and its remove button.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export const TagGroupTagContent = function TagGroupTagContent(
  componentProps: TagGroupTagContent.Props,
) {
  return useTagListPart(tagGroupPrimitive, 'TagGroup', 'tagContent', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagGroupTagContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagGroupTagContentState extends TagGroupTagState {}

export interface TagGroupTagContentProps extends BaseUIComponentProps<
  'div',
  TagGroupTagContentState
> {}

export namespace TagGroupTagContent {
  export type State = TagGroupTagContentState
  export type Props = TagGroupTagContentProps
}
