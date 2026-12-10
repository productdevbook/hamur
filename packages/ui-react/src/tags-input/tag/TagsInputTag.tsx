'use client'
import type * as React from 'react'
import { tagsInputPrimitive, tagsInputTagDefaults } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTagListTag } from '../../internals/tag-list/tagParts'
import type { TagListTagState } from '../../internals/tag-list/tagParts'

/**
 * A tag: a row of the List with its one cell (`TagsInput.TagContent`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputTag = function TagsInputTag(componentProps: TagsInputTag.Props) {
  return useTagListTag(tagsInputPrimitive, 'TagsInput', componentProps, tagsInputTagDefaults)
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputTag.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagsInputTagState extends TagListTagState {
  /**
   * Whether the tag is being edited.
   */
  editing: boolean
}

export interface TagsInputTagProps extends BaseUIComponentProps<'div', TagsInputTagState> {
  children?: React.ReactNode
  /**
   * The tag's text: the entry of `value` this tag shows.
   */
  value: string
  /**
   * The name the announcements read. By default the text of `TagsInput.TagText`.
   */
  label?: string | undefined
  /**
   * Whether the tag should ignore user interaction. It stays focusable and is never removed,
   * edited or moved.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the tag can be removed by a key, by `TagsInput.TagRemove` or by `TagsInput.Clear`.
   * @default true
   */
  removable?: boolean | undefined
}

export namespace TagsInputTag {
  export type State = TagsInputTagState
  export type Props = TagsInputTagProps
}
