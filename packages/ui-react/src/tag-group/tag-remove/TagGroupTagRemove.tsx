'use client'
import type * as React from 'react'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useTagListPart } from '../../internals/tag-list/tagParts'

/**
 * A button that removes its tag. Named "Remove" and the tag's text.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export const TagGroupTagRemove = function TagGroupTagRemove(
  componentProps: TagGroupTagRemove.Props,
) {
  return useTagListPart(tagGroupPrimitive, 'TagGroup', 'tagRemove', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagGroupTagRemove.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TagGroupTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, the group is disabled,
   * or it has no `onRemove`.
   */
  disabled: boolean
}

export interface TagGroupTagRemoveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TagGroupTagRemoveState> {}

export namespace TagGroupTagRemove {
  export type State = TagGroupTagRemoveState
  export type Props = TagGroupTagRemoveProps
}
