'use client'
import type * as React from 'react'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagGroupTagState } from '../tag/TagGroupTag'
import { useTagListPart } from '../../internals/tag-list/tagParts'

/**
 * The text of a tag: it names the tag. Renders `String(value)` when it has no children.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export const TagGroupTagText = function TagGroupTagText(componentProps: TagGroupTagText.Props) {
  return useTagListPart(tagGroupPrimitive, 'TagGroup', 'tagText', componentProps, 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagGroupTagText.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface TagGroupTagTextState extends TagGroupTagState {}

export interface TagGroupTagTextProps extends BaseUIComponentProps<'span', TagGroupTagTextState> {}

export namespace TagGroupTagText {
  export type State = TagGroupTagTextState
  export type Props = TagGroupTagTextProps
}
