'use client'
import type * as React from 'react'
import { tagGroupPrimitive, tagGroupTagDefaults } from '@hamur/ui-dom/tag-group'
import type { GridListActionDetails } from '@hamur/ui-dom'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTagListTag } from '../../internals/tag-list/tagParts'
import type { TagListTagState } from '../../internals/tag-list/tagParts'

/**
 * A tag: a row of the group with its one cell (`TagGroup.TagContent`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export const TagGroupTag = function TagGroupTag(componentProps: TagGroupTag.Props) {
  return useTagListTag(tagGroupPrimitive, 'TagGroup', componentProps, tagGroupTagDefaults)
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagGroupTag.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagGroupTagState extends TagListTagState {
  /**
   * Whether the tag is selected.
   */
  selected: boolean
}

export interface TagGroupTagProps extends BaseUIComponentProps<'div', TagGroupTagState> {
  children?: React.ReactNode
  /**
   * A unique value that identifies this tag.
   */
  value: any
  /**
   * The name the announcements and typeahead read. By default the text of `TagGroup.TagText`.
   */
  label?: string | undefined
  /**
   * Whether the tag should ignore user interaction. It stays focusable and is never removed,
   * moved or selected.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the tag can be removed by a key or by `TagGroup.TagRemove`.
   * @default true
   */
  removable?: boolean | undefined
  /**
   * Whether the tag can be selected, in a group that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Called when the tag is activated: Enter, or a press on a tag that does not select.
   */
  onAction?: ((eventDetails: GridListActionDetails) => void) | undefined
}

export namespace TagGroupTag {
  export type State = TagGroupTagState
  export type Props = TagGroupTagProps
  export type ActionDetails = GridListActionDetails
}
