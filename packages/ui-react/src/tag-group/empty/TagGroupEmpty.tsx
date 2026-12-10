'use client'
import type * as React from 'react'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'

const Context = instanceContext(tagGroupPrimitive)

/**
 * Content shown while the group has no tags. Renders nothing otherwise. It has no ARIA role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export const TagGroupEmpty = function TagGroupEmpty(componentProps: TagGroupEmpty.Props) {
  return usePart(useRootInstance(Context, 'TagGroup'), 'empty', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<TagGroupEmpty.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TagGroupEmptyState {}

export interface TagGroupEmptyProps extends BaseUIComponentProps<'div', TagGroupEmptyState> {}

export namespace TagGroupEmpty {
  export type State = TagGroupEmptyState
  export type Props = TagGroupEmptyProps
}
