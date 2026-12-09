'use client'
import type * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useTagListPart } from '../../internals/tag-list/tagParts'
/**
 * A button that removes its tag. Named "Remove" and the tag's text.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputTagRemove = function TagsInputTagRemove(
  componentProps: TagsInputTagRemove.Props,
) {
  return useTagListPart(tagsInputPrimitive, 'TagsInput', 'tagRemove', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputTagRemove.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface TagsInputTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, or the component is
   * disabled or read-only.
   */
  disabled: boolean
}

export interface TagsInputTagRemoveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TagsInputTagRemoveState> {}

export namespace TagsInputTagRemove {
  export type State = TagsInputTagRemoveState
  export type Props = TagsInputTagRemoveProps
}
