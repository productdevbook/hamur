'use client'
import * as React from 'react'
import type { EmojiPickerGroup as EmojiPickerGroupModel } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'
import { EmojiPickerGroupLabel } from '../group-label/EmojiPickerGroupLabel'
import { EmojiPickerRow } from '../row/EmojiPickerRow'

/**
 * A group of emoji: a `rowgroup` named after its label. Renders its label and rows when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerGroup(
  props: EmojiPickerGroup.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  const instance = useEmojiPickerInstance()
  const partKey = React.useId()
  return usePart(
    instance,
    'group',
    {
      ...rest,
      partKey,
      children: children ?? [
        <EmojiPickerGroupLabel key="label" group={props.group} />,
        ...props.group.rows.map((row) => <EmojiPickerRow key={row.index} row={row} />),
      ],
    },
    'div',
  )
}

export interface EmojiPickerGroupState {}

export interface EmojiPickerGroupProps extends BaseUIComponentProps<
  'div',
  EmojiPickerGroupState
> {
  /**
   * The group to render, from the `List` children function.
   */
  group: EmojiPickerGroupModel
}

export namespace EmojiPickerGroup {
  export type State = EmojiPickerGroupState
  export type Props = EmojiPickerGroupProps
}
