'use client'
import * as React from 'react'
import type { EmojiPickerRow as EmojiPickerRowModel } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'
import { EmojiPickerItem } from '../item/EmojiPickerItem'

/**
 * A row of emoji. Renders its emoji when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerRow(
  props: EmojiPickerRow.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  return usePart(
    useEmojiPickerInstance(),
    'row',
    {
      ...rest,
      partKey: React.useId(),
      children:
        children ?? props.row.cells.map((cell) => <EmojiPickerItem key={cell.key} cell={cell} />),
    },
    'div',
  )
}

export interface EmojiPickerRowState {}

export interface EmojiPickerRowProps extends BaseUIComponentProps<'div', EmojiPickerRowState> {
  /**
   * The row to render, from the `List` children function.
   */
  row: EmojiPickerRowModel
}

export namespace EmojiPickerRow {
  export type State = EmojiPickerRowState
  export type Props = EmojiPickerRowProps
}
