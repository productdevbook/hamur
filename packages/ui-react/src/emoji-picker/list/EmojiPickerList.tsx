'use client'
import * as React from 'react'
import type { EmojiPickerGroup as EmojiPickerGroupModel } from '@hamur/ui-core'
import { getEmojiPickerView } from '@hamur/ui-dom/emoji-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'
import { EmojiPickerGroup } from '../group/EmojiPickerGroup'

const selectView = (state: unknown, options: unknown) =>
  getEmojiPickerView(state as never, options as never)

/**
 * The grid of emoji: a `grid` that holds the roving tab stop. Renders the groups of the window
 * when it has no children, and calls a function child with them.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerList(
  props: EmojiPickerList.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  const instance = useEmojiPickerInstance()
  const view = useSelect(instance, selectView)
  let content: React.ReactNode = null
  if (view.status === 'ready') {
    const groups = view.window.groups
    content =
      typeof children === 'function'
        ? children({ groups, count: view.count })
        : (children ?? groups.map((group) => <EmojiPickerGroup key={group.id} group={group} />))
  }
  return usePart(instance, 'list', { ...rest, children: content }, 'div')
}

export interface EmojiPickerListState {}

export interface EmojiPickerListData {
  /**
   * The groups to render, with the rows of the window.
   */
  groups: EmojiPickerGroupModel[]
  /**
   * The number of emoji shown.
   */
  count: number
}

export interface EmojiPickerListProps extends Omit<
  BaseUIComponentProps<'div', EmojiPickerListState>,
  'children'
> {
  /**
   * The groups to render. A function is called with the groups of the window and the count.
   */
  children?: React.ReactNode | ((list: EmojiPickerListData) => React.ReactNode)
}

export namespace EmojiPickerList {
  export type State = EmojiPickerListState
  export type Props = EmojiPickerListProps
  export type Data = EmojiPickerListData
}
