'use client'
import type * as React from 'react'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TagsInputRootState } from '../root/TagsInputRoot'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'

const Context = instanceContext(tagsInputPrimitive)

/**
 * The tags: a grid with one row per tag, a group while there are none. Place it before the
 * Input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export const TagsInputList = function TagsInputList(componentProps: TagsInputList.Props) {
  return usePart(useRootInstance(Context, 'TagsInput'), 'list', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagsInputList.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagsInputListState extends TagsInputRootState {}

export interface TagsInputListProps extends BaseUIComponentProps<'div', TagsInputListState> {}

export namespace TagsInputList {
  export type State = TagsInputListState
  export type Props = TagsInputListProps
}
